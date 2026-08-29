"""Environment-based configuration for the SentinelGrid inference service."""

from __future__ import annotations

import os
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_ROOT.parent


def _env_int(key: str, default: int) -> int:
    try:
        return int(os.environ.get(key, default))
    except (TypeError, ValueError):
        return default


def _env_float(key: str, default: float) -> float:
    try:
        return float(os.environ.get(key, default))
    except (TypeError, ValueError):
        return default


def artifacts_dir() -> Path:
    """Directory holding the self-contained deployment bundle
    (model.joblib / preprocessor joblib / metadata / thresholds).
    Defaults to backend/artifacts; override with ML_ARTIFACTS_DIR."""
    configured = os.environ.get("ML_ARTIFACTS_DIR")
    if configured:
        return Path(configured).resolve()
    return (BACKEND_ROOT / "artifacts").resolve()


def cors_origins() -> list[str]:
    raw = os.environ.get("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
    return [o.strip() for o in raw.split(",") if o.strip()]


HOST = os.environ.get("BACKEND_HOST", "127.0.0.1")
PORT = _env_int("BACKEND_PORT", 8001)
LOG_LEVEL = os.environ.get("BACKEND_LOG_LEVEL", "info")

# Fallback label threshold for stations that were not part of training
# (dataset-median of the trained stations' thresholds).
DEFAULT_STAGE_THRESHOLD_M = _env_float("DEFAULT_STAGE_THRESHOLD_M", 8.0)

# History quality: below this many hourly samples the response is flagged.
MIN_HISTORY_HOURS = _env_int("MIN_HISTORY_HOURS", 24)
