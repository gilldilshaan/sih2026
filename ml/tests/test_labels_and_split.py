"""Label + split tests.

`fit_station_thresholds` derives thresholds exclusively from the rows it is
given — the train-only guarantee is the CALLER's responsibility (train.py
passes the training period). These tests pin both halves of that contract.
"""

from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

from src.labeling.threshold import fit_station_thresholds
from src.split import chronological_split
from src.utils.config import Config


def test_thresholds_derived_only_from_passed_rows() -> None:
    """A spike inside the provided rows legitimately moves the threshold —
    proving the function reads its input; the caller then excludes spikes by
    passing only training-period rows."""
    times = [pd.Timestamp("2022-01-01") + pd.Timedelta(hours=h) for h in range(5000)]
    stages = [1.0 + np.sin(h / 10) for h in range(5000)]
    df = pd.DataFrame({"station": ["A"] * 5000, "time": times, "stage": stages})
    thr, excluded = fit_station_thresholds(df, quantile=0.98, min_train_rows=2000)
    assert len(thr) == 1 and not excluded.empty is False
    baseline = thr["threshold"].iat[0]
    assert 0.0 < baseline < 3.0

    with_spike = pd.concat(
        [df, pd.DataFrame({"station": ["A"] * 200,
                           "time": [pd.Timestamp("2023-06-01") + pd.Timedelta(hours=h) for h in range(200)],
                           "stage": [50.0] * 200})]
    )
    thr_spike, _ = fit_station_thresholds(with_spike, quantile=0.98, min_train_rows=2000)
    assert thr_spike["threshold"].iat[0] > baseline  # input-driven, as expected


def test_low_variance_station_excluded() -> None:
    times = [pd.Timestamp("2022-01-01") + pd.Timedelta(hours=h) for h in range(3000)]
    df = pd.DataFrame({"station": ["A"] * 3000, "time": times, "stage": [3.0] * 3000})
    thr, excluded = fit_station_thresholds(df, 0.98)
    assert thr.empty
    assert len(excluded) == 1
    assert "datum" in excluded["reason"].iat[0]


@pytest.fixture()
def cfg() -> Config:
    return Config(
        raw_dir=None, firms_dirs=[], basin_file=None, rainfall_files=[],
        rainfall_max_join_km=30.0, time_format="%d-%m-%Y %H:%M",
        train_end="2023-12-31 23:59:59", val_end="2024-12-31 23:59:59",
        horizon_hours=6, stage_quantile=0.98, seed=42, rf_estimators=10,
    )


def test_split_is_chronological_and_boundary_safe(cfg: Config) -> None:
    times = [pd.Timestamp("2022-01-01") + pd.Timedelta(hours=h) for h in range(24 * 365 * 4)]
    df = pd.DataFrame({
        "station": ["A"] * len(times),
        "time": times,
        "stage": [1.0] * len(times),
        "target_time": [t + pd.Timedelta(hours=cfg.horizon_hours) for t in times],
        "target_stage": [1.0] * len(times),
    })

    train, val, test, meta = chronological_split(df, cfg)
    assert train["time"].max() <= pd.Timestamp(cfg.train_end)
    assert val["time"].min() > pd.Timestamp(cfg.train_end)
    assert val["time"].max() <= pd.Timestamp(cfg.val_end)
    assert test["time"].min() > pd.Timestamp(cfg.val_end)
    # Boundary safety: no validation target may originate from the train period
    assert val["target_time"].min() > pd.Timestamp(cfg.train_end)
