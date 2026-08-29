"""Chronological train/validation/test splitting for hourly time series.

Splits are assigned by prediction time `t`. Rows whose target time
`t + horizon` crosses a split boundary are **excluded** so that no target
derived from one period is used to evaluate a model trained on another.
No shuffling is ever performed.
"""

from __future__ import annotations

import pandas as pd

from src.utils.config import Config


def chronological_split(
    df: pd.DataFrame, cfg: Config
) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame, dict[str, dict[str, str]]]:
    train_end = pd.Timestamp(cfg.train_end)
    val_end = pd.Timestamp(cfg.val_end)
    h = pd.Timedelta(hours=cfg.horizon_hours)

    t = df["time"]
    target_inside_train = df["target_time"] <= train_end
    target_inside_val = (df["target_time"] > train_end) & (df["target_time"] <= val_end)

    train = df[(t <= train_end) & target_inside_train].copy()
    val = df[(t > train_end) & (t <= val_end) & target_inside_val].copy()
    test = df[t > val_end].copy()
    # The test period has no future boundary to protect; its targets are the
    # final held-out years by construction.

    meta = {
        "train": {"start": str(train["time"].min()), "end": str(train["time"].max()), "rows": str(len(train))},
        "validation": {"start": str(val["time"].min()), "end": str(val["time"].max()), "rows": str(len(val))},
        "test": {"start": str(test["time"].min()), "end": str(test["time"].max()), "rows": str(len(test))},
    }
    return train, val, test, meta
