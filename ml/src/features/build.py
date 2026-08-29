"""Causal feature engineering for hourly flood-risk modeling (v2).

Every feature is computed only from observations at or before time t; the
prediction target always lives in the future (t + horizon). A registry
(`FEATURE_CATALOG`) documents name, formula, required columns, window and
unit for every feature, and is emitted to reports/feature_catalog.md.

v2 additions over v1 (all causal):
  rainfall: 12 h total, 3 h mean intensity, 3 h max, 3 h acceleration
  water level: recent minima (6/24 h), 7-day baseline mean, deviation from
               that baseline, 30-day range position
  temporal: day-of-week, meteorological season
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd


@dataclass(frozen=True)
class FeatureSpec:
    name: str
    formula: str
    requires: str
    window: str
    unit: str


def _specs() -> list[FeatureSpec]:
    s: list[FeatureSpec] = []
    for lag in (1, 3, 6, 24):
        s.append(FeatureSpec(f"stage_lag_{lag}h", f"stage(t−{lag}h)", "stage", f"{lag}h", "m"))
    for h in (1, 3, 6):
        s.append(FeatureSpec(f"stage_delta_{h}h", f"stage(t) − stage(t−{h}h)", "stage", f"{h}h", "m"))
    for w in (6, 24):
        s.append(FeatureSpec(f"stage_roll_mean_{w}h", f"mean(stage, {w}h ending t)", "stage", f"{w}h", "m"))
        s.append(FeatureSpec(f"stage_roll_std_{w}h", f"std(stage, {w}h ending t)", "stage", f"{w}h", "m"))
        s.append(FeatureSpec(f"stage_roll_max_{w}h", f"max(stage, {w}h ending t)", "stage", f"{w}h", "m"))
    # v2 water-level features
    s.append(FeatureSpec("stage_roll_min_6h", "min(stage, 6h ending t)", "stage", "6h", "m"))
    s.append(FeatureSpec("stage_roll_min_24h", "min(stage, 24h ending t)", "stage", "24h", "m"))
    s.append(
        FeatureSpec(
            "stage_roll_mean_168h",
            "mean(stage, 168h (7-day) ending t) — recent baseline",
            "stage",
            "168h",
            "m",
        )
    )
    s.append(
        FeatureSpec(
            "stage_baseline_dev_168h",
            "stage − stage_roll_mean_168h (deviation from normal conditions)",
            "stage",
            "168h",
            "m",
        )
    )
    s.append(
        FeatureSpec(
            "stage_range_pos_720h",
            "(stage − min)/(max − min) over 720h (30 days) — position in recent range",
            "stage",
            "720h",
            "0–1",
        )
    )
    # Rainfall
    for h in (1, 3, 6, 12, 24, 48):
        s.append(FeatureSpec(f"rain_sum_{h}h", f"Σ rain(t−{h}h … t], min_count=1", "rain", f"{h}h", "mm"))
    s.append(FeatureSpec("rain_nan_count_24h", "missing rain hours in last 24 h", "rain", "24h", "count"))
    s.append(FeatureSpec("rain_max_6h", "max hourly rain in last 6 h", "rain", "6h", "mm"))
    # v2 rainfall features
    s.append(FeatureSpec("rain_max_3h", "max hourly rain in last 3 h", "rain", "3h", "mm"))
    s.append(
        FeatureSpec(
            "rain_mean_intensity_3h",
            "rain_sum_3h / 3 — mean rainfall intensity",
            "rain",
            "3h",
            "mm/h",
        )
    )
    s.append(
        FeatureSpec(
            "rain_accel_3h",
            "rain_sum_3h(t) − rain_sum_3h(t−3h) — rainfall acceleration",
            "rain",
            "3h+3h",
            "mm",
        )
    )
    # Discharge (only active when a discharge join exists)
    for lag in (1, 6):
        s.append(FeatureSpec(f"discharge_lag_{lag}h", f"discharge(t−{lag}h)", "discharge", f"{lag}h", "m3/s"))
    s.append(FeatureSpec("discharge_delta_6h", "discharge(t) − discharge(t−6h)", "discharge", "6h", "m3/s"))
    # Temporal
    s.append(FeatureSpec("hour", "hour of day of t", "time", "—", "h"))
    s.append(FeatureSpec("dayofweek", "day of week of t (0=Mon)", "time", "—", "day"))
    s.append(FeatureSpec("month", "month of year of t", "time", "—", "month"))
    s.append(FeatureSpec("season", "meteorological season (0=DJF,1=MAM,2=JJA,3=SON)", "time", "—", "index"))
    s.append(FeatureSpec("is_monsoon", "month ∈ {Jun..Sep}", "time", "—", "flag"))
    return s


FEATURE_CATALOG: list[FeatureSpec] = _specs()


def feature_names() -> list[str]:
    return [spec.name for spec in FEATURE_CATALOG]


def feature_catalog_markdown() -> str:
    lines = [
        "# Feature Catalog (v2)",
        "",
        "All features are **causal**: computed from data at or before prediction time `t`. "
        "The target is always in the future (`t + horizon`).",
        "",
        "| Feature | Formula | Requires | Window | Unit |",
        "| --- | --- | --- | --- | --- |",
    ]
    for spec in FEATURE_CATALOG:
        lines.append(f"| `{spec.name}` | {spec.formula} | {spec.requires} | {spec.window} | {spec.unit} |")
    lines.append(
        "\nMissing telemetry is **never interpolated**: rain accumulation uses `min_count=1` "
        "and a `rain_nan_count_24h` feature exposes sensor gaps instead of hiding them. "
        "Long-window baselines (168 h / 720 h) use `min_periods` so early rows stay usable."
    )
    return "\n".join(lines)


def _hourly_grid(df: pd.DataFrame) -> pd.DataFrame:
    """Resample one station's series onto a strict hourly grid (no interpolation)."""
    df = df.set_index("time").sort_index()
    return df.resample("1h").mean(numeric_only=True)


def build_features(
    stage: pd.DataFrame,
    rain: pd.DataFrame | None,
    discharge: pd.DataFrame | None,
    horizon_hours: int,
) -> pd.DataFrame:
    """Build the model matrix.

    Parameters
    ----------
    stage : DataFrame  — hourly per-station frame with columns [station, time, stage].
    rain : DataFrame   — hourly per-station frame with columns [station, time, value] (mm) or None.
    discharge : DataFrame | None — hourly per-station frame with [station, time, value] (m³/s).
    horizon_hours : prediction horizon H; target is stage(t + H).

    Returns a frame keyed by (station, t) with features and the `target_time`,
    `target_stage` columns (label assignment happens in labeling/).
    """
    out_parts: list[pd.DataFrame] = []

    def _by_station(df: pd.DataFrame | None) -> dict:
        if df is None or df.empty or "station" not in df.columns:
            return {}
        return {k: v for k, v in df.groupby("station")}

    rain_by_station = _by_station(rain)
    dis_by_station = _by_station(discharge)

    for station, grp in stage.groupby("station"):
        g = _hourly_grid(grp)[["stage"]].copy()

        # ── water level (causal lags / deltas / rolling stats) ──
        for lag in (1, 3, 6, 24):
            g[f"stage_lag_{lag}h"] = g["stage"].shift(lag)
        for h in (1, 3, 6):
            g[f"stage_delta_{h}h"] = g["stage"] - g[f"stage_lag_{h}h"]
        for w in (6, 24):
            g[f"stage_roll_mean_{w}h"] = g["stage"].rolling(w, min_periods=max(2, w // 3)).mean()
            g[f"stage_roll_std_{w}h"] = g["stage"].rolling(w, min_periods=max(2, w // 3)).std()
            g[f"stage_roll_max_{w}h"] = g["stage"].rolling(w, min_periods=max(2, w // 3)).max()
        g["stage_roll_min_6h"] = g["stage"].rolling(6, min_periods=2).min()
        g["stage_roll_min_24h"] = g["stage"].rolling(24, min_periods=6).min()
        g["stage_roll_mean_168h"] = g["stage"].rolling(168, min_periods=72).mean()
        g["stage_baseline_dev_168h"] = g["stage"] - g["stage_roll_mean_168h"]
        roll_min_720 = g["stage"].rolling(720, min_periods=168).min()
        roll_max_720 = g["stage"].rolling(720, min_periods=168).max()
        g["stage_range_pos_720h"] = (g["stage"] - roll_min_720) / (
            roll_max_720 - roll_min_720 + 1e-9
        )

        # ── rainfall ──
        rg = rain_by_station.get(station)
        if rg is not None and len(rg):
            r = _hourly_grid(rg)[["value"]].rename(columns={"value": "rain"})
            r["rain"] = r["rain"].clip(lower=0)  # negatives already masked in QC
            g = g.join(r, how="left")
        else:
            g["rain"] = np.nan

        for h in (1, 3, 6, 12, 24, 48):
            g[f"rain_sum_{h}h"] = g["rain"].rolling(h, min_periods=1).sum()
        g["rain_nan_count_24h"] = g["rain"].isna().rolling(24, min_periods=1).sum()
        g["rain_max_6h"] = g["rain"].rolling(6, min_periods=1).max()
        g["rain_max_3h"] = g["rain"].rolling(3, min_periods=1).max()
        g["rain_mean_intensity_3h"] = g["rain_sum_3h"] / 3.0
        g["rain_accel_3h"] = g["rain_sum_3h"] - g["rain_sum_3h"].shift(3)

        # ── discharge (only when a join exists) ──
        dg = dis_by_station.get(station)
        if dg is not None and len(dg):
            d = _hourly_grid(dg)[["value"]].rename(columns={"value": "discharge"})
            d["discharge"] = d["discharge"].clip(lower=0)
            g = g.join(d, how="left")
        else:
            g["discharge"] = np.nan
        g["discharge_lag_1h"] = g["discharge"].shift(1)
        g["discharge_lag_6h"] = g["discharge"].shift(6)
        g["discharge_delta_6h"] = g["discharge"] - g["discharge_lag_6h"]

        # ── temporal ──
        g["hour"] = g.index.hour
        g["dayofweek"] = g.index.dayofweek
        g["month"] = g.index.month
        g["season"] = (g.index.month % 12) // 3
        g["is_monsoon"] = np.isin(g.index.month, [6, 7, 8, 9]).astype(float)

        # Target time: everything above uses data ≤ t; target lives at t + H.
        g["target_time"] = g.index + pd.Timedelta(hours=horizon_hours)
        g["target_stage"] = g["stage"].shift(-horizon_hours)
        g["station"] = station
        g["time"] = g.index

        out_parts.append(g.reset_index(drop=True))

    names_used = feature_names()
    cols = (
        ["station", "time", "target_time", "target_stage"]
        + names_used
        + ["stage", "rain", "discharge"]
    )
    out = pd.concat(out_parts, ignore_index=True)
    for col in cols:
        if col not in out.columns:
            out[col] = np.nan
    return out[cols]
