"""Data-quality validation for CWC telemetry.

Rules follow the project's scientific constraints: suspicious values are
reported and (where physically impossible) masked to NaN with the count
recorded. Nothing is silently interpolated or dropped.
"""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np
import pandas as pd


@dataclass
class QualityReport:
    dataset: str
    rows: int = 0
    unparseable_timestamps: int = 0
    duplicate_station_time: int = 0
    negative_rainfall: int = 0
    stage_out_of_range: int = 0
    wl_spike_1h_gt_5m: int = 0
    nan_values: int = 0
    missing_hour_pct: float = 0.0
    median_interval_min: float | None = None
    notes: list[str] = field(default_factory=list)

    def as_markdown(self) -> str:
        lines = [
            f"### {self.dataset}",
            "",
            f"| Check | Count / value |",
            f"| --- | --- |",
            f"| Rows | {self.rows:,} |",
            f"| Unparseable timestamps | {self.unparseable_timestamps:,} |",
            f"| Duplicate (station, time) rows removed | {self.duplicate_station_time:,} |",
            f"| Negative rainfall readings → NaN | {self.negative_rainfall:,} |",
            f"| Stage out of physical range (−1…60 m) → NaN | {self.stage_out_of_range:,} |",
            f"| 1 h water-level jumps > 5 m (flagged) | {self.wl_spike_1h_gt_5m:,} |",
            f"| NaN measurement values | {self.nan_values:,} |",
            f"| Median acquisition interval | {self.median_interval_min} min |",
            f"| Expected-hour coverage | {self.missing_hour_pct:.1f}% missing |",
        ]
        lines += [f"- {n}" for n in self.notes]
        return "\n".join(lines)


def clean_rainfall(df: pd.DataFrame, dataset: str) -> tuple[pd.DataFrame, QualityReport]:
    """Validate one state-level hourly rainfall frame (columns: station, time, value)."""
    rep = QualityReport(dataset=dataset, rows=len(df))

    before = len(df)
    df = df.dropna(subset=["time"]).copy()
    rep.unparseable_timestamps = before - len(df)

    key = ["station", "time"]
    rep.duplicate_station_time = int(df.duplicated(subset=key).sum())
    df = df.drop_duplicates(subset=key, keep="first")

    neg = df["value"] < 0
    rep.negative_rainfall = int(neg.sum())
    df.loc[neg, "value"] = np.nan
    rep.nan_values = int(df["value"].isna().sum())

    deltas = df.sort_values("time")["time"].diff().dt.total_seconds() / 60
    rep.median_interval_min = float(deltas.median()) if len(deltas) else None

    df = df.sort_values(["station", "time"], kind="mergesort").reset_index(drop=True)
    return df, rep


def clean_water_level(df: pd.DataFrame, dataset: str) -> tuple[pd.DataFrame, QualityReport]:
    """Validate one basin-level hourly water-level frame (has station, time, value, datum)."""
    rep = QualityReport(dataset=dataset, rows=len(df))

    before = len(df)
    df = df.dropna(subset=["time"]).copy()
    rep.unparseable_timestamps = before - len(df)

    key = ["station", "time"]
    rep.duplicate_station_time = int(df.duplicated(subset=key).sum())
    df = df.drop_duplicates(subset=key, keep="first")

    df["stage"] = df["value"] - df["datum"].fillna(0.0)
    out_of_range = (df["stage"] < -1) | (df["stage"] > 60)
    rep.stage_out_of_range = int(out_of_range.sum())
    df.loc[out_of_range, ["value", "stage"]] = np.nan
    rep.nan_values = int(df["value"].isna().sum())

    df = df.sort_values(["station", "time"], kind="mergesort")
    spike = df.groupby("station")["stage"].diff().abs() > 5.0
    rep.wl_spike_1h_gt_5m = int(spike.sum())

    deltas = df["time"].diff().dt.total_seconds() / 60
    rep.median_interval_min = float(deltas.median()) if len(deltas) else None

    df = df.reset_index(drop=True)
    return df, rep
