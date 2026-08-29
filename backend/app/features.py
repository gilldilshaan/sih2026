"""Inference-time feature construction.

Mirrors the training pipeline (ml/src/features/build.py) exactly: hourly
resample, causal lags / rolling windows ending at t, temporal features.
The prediction uses the latest grid row; the 6 h-ahead target is what the
model's probability refers to.
"""

from __future__ import annotations

from datetime import datetime

import numpy as np
import pandas as pd


def build_inference_features(
    readings: list[dict],
    current_time: datetime,
    horizon_hours: int,
) -> tuple[dict[str, float], int]:
    """Compute the model feature vector from a station's telemetry window.

    Parameters
    ----------
    readings : list of dicts with keys `time` (datetime), `stage` (m above
        gauge zero, NaN ok), `rain` (mm, NaN ok), `discharge` (m³/s, NaN ok).
    current_time : prediction time t (the grid is truncated to ≤ t).
    horizon_hours : H — reported back for reference; the model's score is
        P(stage(t+H) ≥ θ_station).

    Returns
    -------
    (features, history_hours) — feature vector for time t and the number of
    hourly samples with a known stage in the provided window.
    """
    if not readings:
        return {}, 0

    df = pd.DataFrame(readings)
    df = df.dropna(subset=["time"]).sort_values("time")
    # Normalize everything to naive UTC so mixed tz-aware/naive inputs and the
    # truncation bound always compare cleanly.
    df["time"] = pd.to_datetime(df["time"], utc=True, errors="coerce").dt.tz_convert(None)
    df = df.dropna(subset=["time"]).sort_values("time")
    grid = (
        df.set_index("time")
        .resample("1h")
        .mean(numeric_only=True)
        .loc[: pd.Timestamp(current_time).tz_convert("UTC").tz_localize(None)
              if current_time.tzinfo else pd.Timestamp(current_time).floor("h")]
    )
    if grid.empty:
        return {}, 0

    g = grid.copy()
    # Optional channels may be entirely absent from the payload (e.g. a
    # water-level-only station) — keep them as NaN columns so the feature
    # builder and the preprocessor's imputer handle them uniformly.
    for col in ("stage", "rain", "discharge"):
        if col not in g.columns:
            g[col] = np.nan
    history_hours = int(g["stage"].notna().sum())

    # Water level (causal lags / deltas / rolling statistics)
    for lag in (1, 3, 6, 24):
        g[f"stage_lag_{lag}h"] = g["stage"].shift(lag)
    for h in (1, 3, 6):
        g[f"stage_delta_{h}h"] = g["stage"] - g[f"stage_lag_{h}h"]
    for w in (6, 24):
        mp = max(2, w // 3)
        g[f"stage_roll_mean_{w}h"] = g["stage"].rolling(w, min_periods=mp).mean()
        g[f"stage_roll_std_{w}h"] = g["stage"].rolling(w, min_periods=mp).std()
        g[f"stage_roll_max_{w}h"] = g["stage"].rolling(w, min_periods=mp).max()
    g["stage_roll_min_6h"] = g["stage"].rolling(6, min_periods=2).min()
    g["stage_roll_min_24h"] = g["stage"].rolling(24, min_periods=6).min()
    g["stage_roll_mean_168h"] = g["stage"].rolling(168, min_periods=72).mean()
    g["stage_baseline_dev_168h"] = g["stage"] - g["stage_roll_mean_168h"]
    roll_min_720 = g["stage"].rolling(720, min_periods=168).min()
    roll_max_720 = g["stage"].rolling(720, min_periods=168).max()
    g["stage_range_pos_720h"] = (g["stage"] - roll_min_720) / (roll_max_720 - roll_min_720 + 1e-9)

    # Rainfall
    for h in (1, 3, 6, 12, 24, 48):
        g[f"rain_sum_{h}h"] = g["rain"].rolling(h, min_periods=1).sum()
    g["rain_nan_count_24h"] = g["rain"].isna().rolling(24, min_periods=1).sum()
    g["rain_max_6h"] = g["rain"].rolling(6, min_periods=1).max()
    g["rain_max_3h"] = g["rain"].rolling(3, min_periods=1).max()
    g["rain_mean_intensity_3h"] = g["rain_sum_3h"] / 3.0
    g["rain_accel_3h"] = g["rain_sum_3h"] - g["rain_sum_3h"].shift(3)

    # Discharge (optional channel)
    g["discharge_lag_1h"] = g["discharge"].shift(1)
    g["discharge_lag_6h"] = g["discharge"].shift(6)
    g["discharge_delta_6h"] = g["discharge"] - g["discharge_lag_6h"]

    # Temporal
    g["hour"] = g.index.hour
    g["dayofweek"] = g.index.dayofweek
    g["month"] = g.index.month
    g["season"] = (g.index.month % 12) // 3
    g["is_monsoon"] = np.isin(g.index.month, [6, 7, 8, 9]).astype(float)

    last = g.iloc[-1]

    def val(key: str, fallback: float) -> float:
        v = last.get(key)
        if v is None or v != v:  # missing or NaN
            return fallback
        return float(v)

    fb_hour = float(current_time.hour)
    fb_dow = float(current_time.weekday())
    fb_month = float(current_time.month)
    fb_season = float((current_time.month % 12) // 3)
    fb_monsoon = 1.0 if current_time.month in (6, 7, 8, 9) else 0.0

    features = {
        "stage_lag_1h": last.get("stage_lag_1h"),
        "stage_lag_3h": last.get("stage_lag_3h"),
        "stage_lag_6h": last.get("stage_lag_6h"),
        "stage_lag_24h": last.get("stage_lag_24h"),
        "stage_delta_1h": last.get("stage_delta_1h"),
        "stage_delta_3h": last.get("stage_delta_3h"),
        "stage_delta_6h": last.get("stage_delta_6h"),
        "stage_roll_mean_6h": last.get("stage_roll_mean_6h"),
        "stage_roll_std_6h": last.get("stage_roll_std_6h"),
        "stage_roll_max_6h": last.get("stage_roll_max_6h"),
        "stage_roll_mean_24h": last.get("stage_roll_mean_24h"),
        "stage_roll_std_24h": last.get("stage_roll_std_24h"),
        "stage_roll_max_24h": last.get("stage_roll_max_24h"),
        "stage_roll_min_6h": last.get("stage_roll_min_6h"),
        "stage_roll_min_24h": last.get("stage_roll_min_24h"),
        "stage_roll_mean_168h": last.get("stage_roll_mean_168h"),
        "stage_baseline_dev_168h": last.get("stage_baseline_dev_168h"),
        "stage_range_pos_720h": last.get("stage_range_pos_720h"),
        "rain_sum_1h": last.get("rain_sum_1h"),
        "rain_sum_3h": last.get("rain_sum_3h"),
        "rain_sum_6h": last.get("rain_sum_6h"),
        "rain_sum_12h": last.get("rain_sum_12h"),
        "rain_sum_24h": last.get("rain_sum_24h"),
        "rain_sum_48h": last.get("rain_sum_48h"),
        "rain_nan_count_24h": last.get("rain_nan_count_24h"),
        "rain_max_6h": last.get("rain_max_6h"),
        "rain_max_3h": last.get("rain_max_3h"),
        "rain_mean_intensity_3h": last.get("rain_mean_intensity_3h"),
        "rain_accel_3h": last.get("rain_accel_3h"),
        "discharge_lag_1h": last.get("discharge_lag_1h"),
        "discharge_lag_6h": last.get("discharge_lag_6h"),
        "discharge_delta_6h": last.get("discharge_delta_6h"),
        "hour": val("hour", fb_hour),
        "dayofweek": val("dayofweek", fb_dow),
        "month": val("month", fb_month),
        "season": val("season", fb_season),
        "is_monsoon": val("is_monsoon", fb_monsoon),
    }
    features = {k: (float(v) if v is not None and v == v else float("nan")) for k, v in features.items()}
    return features, history_hours
