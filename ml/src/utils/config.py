"""Path and configuration utilities for the SentinelGrid ML pipeline."""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

ML_ROOT = Path(__file__).resolve().parents[2]


@dataclass
class Config:
    """Typed view over configs/config.json."""

    raw_dir: Path
    firms_dirs: list[Path]
    basin_file: Path
    rainfall_files: list[Path]
    rainfall_max_join_km: float
    time_format: str
    train_end: str
    val_end: str
    horizon_hours: int
    stage_quantile: float
    seed: int
    rf_estimators: int
    extra: dict[str, Any] = field(default_factory=dict)


def load_config(path: Path | None = None) -> Config:
    cfg_path = path or (ML_ROOT / "configs" / "config.json")
    with open(cfg_path, "r", encoding="utf-8") as fh:
        raw = json.load(fh)
    data = raw["data"]
    time_cfg = raw["time"]
    label = raw["label"]
    models = raw.get("models", {})
    return Config(
        raw_dir=(ML_ROOT / data["raw_dir"]).resolve(),
        firms_dirs=[(ML_ROOT / d).resolve() for d in data.get("firms_dirs", [])],
        basin_file=(ML_ROOT / data["raw_dir"]).resolve() / data["basin_file"],
        rainfall_files=[
            (ML_ROOT / data["raw_dir"]).resolve() / f for f in data.get("rainfall_files", [])
        ],
        rainfall_max_join_km=float(data.get("rainfall_max_join_km", 30.0)),
        time_format=time_cfg["format"],
        train_end=time_cfg["train_end"],
        val_end=time_cfg["val_end"],
        horizon_hours=int(label["horizon_hours"]),
        stage_quantile=float(label["stage_quantile"]),
        seed=int(models.get("seed", 42)),
        rf_estimators=int(models.get("rf_estimators", 300)),
        extra=raw,
    )


def reports_dir() -> Path:
    d = ML_ROOT / "reports"
    d.mkdir(parents=True, exist_ok=True)
    return d


def figures_dir() -> Path:
    d = reports_dir() / "figures"
    d.mkdir(parents=True, exist_ok=True)
    return d


def artifacts_dir() -> Path:
    d = ML_ROOT / "artifacts"
    d.mkdir(parents=True, exist_ok=True)
    return d
