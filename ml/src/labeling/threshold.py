"""Label construction.

The CWC telemetry exports contain **no official warning/danger-level columns**
(verified during the dataset audit). The defensible prototype label is a
station-specific *high-stage exceedance* target:

    label(t) = 1  if  stage(t + H) ≥ θ_station
    θ_station = quantile_q(stage) computed on the **training period only**

Because θ is estimated from training data alone and applied everywhere, no
label information leaks from validation/test periods. When official CWC
warning/danger levels become available they can replace θ_station without
touching the rest of the pipeline.
"""

from __future__ import annotations

import pandas as pd


def fit_station_thresholds(
    train_df: pd.DataFrame,
    quantile: float,
    min_train_rows: int = 2000,
    min_stage_std: float = 0.30,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Station-specific stage thresholds from TRAIN-period stages only.

    `train_df` must already be restricted to the training period and contain
    columns [station, stage].

    Station eligibility (documented exclusions, never silent):
      * `min_train_rows` — enough training observations for a stable quantile
      * `min_stage_std`  — stage variability; near-zero spread usually means a
        mismatched gauge datum (RL_of_zeroGauge), which would make the
        threshold meaningless and label almost every row as an event.

    Returns (thresholds, excluded) where `excluded` lists the reason per station.
    """
    grp = train_df.dropna(subset=["stage"]).groupby("station")
    stats = grp["stage"].agg(rows="size", std="std", threshold=lambda s: s.quantile(quantile)).reset_index()

    def _reason(row: pd.Series) -> str:
        if row["rows"] < min_train_rows:
            return f"only {int(row['rows'])} train rows (< {min_train_rows})"
        if row["std"] < min_stage_std:
            return (
                f"stage std {row['std']:.2f} m < {min_stage_std} m "
                "(possible gauge-datum mismatch)"
            )
        return ""

    stats["reason"] = stats.apply(_reason, axis=1)
    ok = stats[stats["reason"] == ""][["station", "threshold", "rows", "std"]].reset_index(drop=True)
    excluded = stats[stats["reason"] != ""][["station", "rows", "std", "reason"]].reset_index(drop=True)
    return ok, excluded


def assign_labels(
    df: pd.DataFrame, thresholds: pd.DataFrame
) -> pd.DataFrame:
    """Add `label` = 1 if target_stage ≥ station threshold.

    Rows whose station has no training-period threshold (e.g. stations that
    only appear later in time) cannot be labelled and are dropped, with the
    count recorded in `label_dropped_no_threshold`.
    """
    out = df.merge(thresholds, on="station", how="left")
    out["label_dropped_no_threshold"] = int(out["threshold"].isna().sum())
    out = out.dropna(subset=["threshold"])
    out["label"] = (out["target_stage"] >= out["threshold"]).astype("int8")
    return out.dropna(subset=["target_stage"])
