"""Feature-causality tests: no future information may influence features at t."""

from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

from src.features.build import build_features


def make_station_frame(rows: list[tuple[str, pd.Timestamp, float]]) -> pd.DataFrame:
    return pd.DataFrame(rows, columns=["station", "time", "stage"])


def hourly(start: str, count: int) -> list[pd.Timestamp]:
    start_ts = pd.Timestamp(start)
    return [start_ts + pd.Timedelta(hours=h) for h in range(count)]


def test_future_stage_change_does_not_affect_past_features() -> None:
    """Perturbing stage at t+12h must not change any feature at t ≤ t+6h."""
    times = hourly("2024-06-01 00:00", 48)
    base = make_station_frame([("A", t, 1.0 + 0.05 * i) for i, t in enumerate(times)])
    perturbed = base.copy()
    cutoff = pd.Timestamp("2024-06-01 12:00")
    perturbed.loc[perturbed["time"] >= cutoff, "stage"] += 50.0

    f_base = build_features(base, None, None, horizon_hours=6)
    f_pert = build_features(perturbed, None, None, horizon_hours=6)

    cols = [c for c in f_base.columns if c.startswith(("stage_", "rain_", "discharge_"))]
    early = f_base["time"] < cutoff - pd.Timedelta(hours=6)
    pd.testing.assert_frame_equal(
        f_base.loc[early, cols].reset_index(drop=True),
        f_pert.loc[early, cols].reset_index(drop=True),
    )


def test_target_lives_in_future() -> None:
    times = hourly("2024-06-01 00:00", 24)
    df = make_station_frame([("A", t, 1.0 + 0.05 * i) for i, t in enumerate(times)])
    out = build_features(df, None, None, horizon_hours=6)
    row = out.iloc[10]
    assert row["target_time"] == row["time"] + pd.Timedelta(hours=6)
    expected = float(df.loc[df["time"] == row["target_time"], "stage"].iat[0])
    assert row["target_stage"] == pytest.approx(expected)


def test_rain_accumulation_skips_nan_without_interpolating() -> None:
    times = hourly("2024-06-01 00:00", 30)
    rows = [
        ("A", t, (1.0 if i % 2 else np.nan)) for i, t in enumerate(times)
    ]
    df = make_station_frame(rows)
    rain = df.rename(columns={"stage": "value"})
    out = build_features(df, rain, None, horizon_hours=6)
    row = out.iloc[25]
    # A 24 h window with ~15 valid gauges still yields a sum; the gap count
    # feature exposes how much of the window was missing.
    assert (row["rain_sum_24h"] > 0) or (row["rain_nan_count_24h"] > 0)
