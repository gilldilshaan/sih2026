"""Boundary-lock test for the flood risk decision + severity contract.

Locks the exact released thresholds so ANY accidental edit to the decision
threshold, the 2*threshold MEDIUM floor, the 0.35 HIGH floor, the 0.70
CRITICAL floor, or boundary inclusivity fails loudly here.

Sources of truth:
    ml/artifacts/model.joblib                    -> decision_threshold
    ml/src/inference/predict.py severity_band()  -> public risk mapping
    backend/app/predictor.py score()             -> same bands (0.70/0.35/2*tau)
    esp32/src/flood_model.c flood_model_risk_level() -> same bands

IMPORTANT: the operational MEDIUM floor is computed as 2 * decision_threshold
= 0.09416019746390125..., NOT literal 0.094. Prose such as "0.094" is an
approximation; the code has no 0.094 constant. The tests pin 2*tau so a
substitution of the literal value (or a threshold retrain without a contract
update) fails.
"""

from __future__ import annotations

import json
from pathlib import Path

import joblib
import numpy as np
import pytest

from src.inference.predict import InferenceEngine, severity_band
from src.models.preprocess import FeaturePreprocessor

ARTIFACTS = Path(__file__).resolve().parents[1] / "artifacts"

# Released contract constants (pinned; see module docstring).
THRESHOLD = 0.047080098731950626        # decision_threshold in model.joblib
MEDIUM_FLOOR = 2.0 * THRESHOLD          # 0.09416019746390125..., not 0.094
HIGH_FLOOR = 0.35
CRITICAL_FLOOR = 0.70
PROSE_MEDIUM_094 = 0.094                # documented shorthand only

# Deterministic epsilon far from float64 rounding at any boundary.
EPS = 1e-9

FEATURES = ["f1"]


class FixedPipeline:
    """Module-level so joblib can serialize it. Returns a fixed P(event)."""

    def __init__(self, p_event: float = 0.5) -> None:
        self.p_event = float(p_event)

    def predict_proba(self, X):
        p = np.full((len(X), 2), self.p_event)
        p[:, 1] = self.p_event
        p[:, 0] = 1.0 - self.p_event
        return p


def _engine(tmp_path: Path, p_event: float) -> InferenceEngine:
    tmp_path.mkdir(parents=True, exist_ok=True)
    pre = FeaturePreprocessor().fit(np.full((3, len(FEATURES)), np.nan), FEATURES)
    joblib.dump(pre, tmp_path / "preprocessor.joblib")
    joblib.dump(
        {
            "pipeline": FixedPipeline(p_event),
            "decision_threshold": THRESHOLD,
            "model_name": "test",
            "model_version": "test",
        },
        tmp_path / "model.joblib",
    )
    with open(tmp_path / "model_metadata.json", "w", encoding="utf-8") as fh:
        json.dump({"features": FEATURES, "model_name": "test"}, fh)
    return InferenceEngine(tmp_path)


def test_locked_constants_match_released_artifact() -> None:
    """The pinned constants must equal the released model artifact."""
    bundle = joblib.load(ARTIFACTS / "model.joblib")
    assert abs(float(bundle["decision_threshold"]) - THRESHOLD) < 1e-15
    assert MEDIUM_FLOOR == 2.0 * THRESHOLD


def test_medium_floor_is_two_times_threshold_not_literal_0_094() -> None:
    """The code floor is 2*tau=0.09416...; literal 0.094 sits just below it."""
    assert PROSE_MEDIUM_094 < MEDIUM_FLOOR
    assert severity_band(PROSE_MEDIUM_094, THRESHOLD) == "LOW"


RISK_CASES = [
    # (proba, expected severity) — explicit expected values at every boundary.
    (0.0, "LOW"),
    (THRESHOLD, "LOW"),                 # event fires at threshold; risk is not yet MEDIUM
    (MEDIUM_FLOOR - EPS, "LOW"),
    (MEDIUM_FLOOR, "MEDIUM"),           # inclusive lower edge of MEDIUM
    (MEDIUM_FLOOR + EPS, "MEDIUM"),
    (HIGH_FLOOR - EPS, "MEDIUM"),
    (HIGH_FLOOR, "HIGH"),               # inclusive lower edge of HIGH
    (HIGH_FLOOR + EPS, "HIGH"),
    (CRITICAL_FLOOR - EPS, "HIGH"),
    (CRITICAL_FLOOR, "CRITICAL"),       # inclusive lower edge of CRITICAL
    (CRITICAL_FLOOR + EPS, "CRITICAL"),
]


@pytest.mark.parametrize(("proba", "expected"), RISK_CASES)
def test_risk_band_boundaries(proba: float, expected: str) -> None:
    assert severity_band(proba, THRESHOLD) == expected


EVENT_CASES = [
    # (proba, alert_triggered) — event decision threshold behaviour.
    (0.0, False),
    (THRESHOLD - EPS, False),
    (THRESHOLD, True),                  # inclusive: >= threshold fires
    (THRESHOLD + EPS, True),
    (0.9, True),
]


@pytest.mark.parametrize(("proba", "expected"), EVENT_CASES)
def test_event_decision_boundaries(tmp_path: Path, proba: float, expected: bool) -> None:
    engine = _engine(tmp_path / f"ev_{proba!r}", proba)
    result = engine.predict({"f1": 1.0})
    assert result["alert_triggered"] is expected
    assert result["decision_threshold"] == THRESHOLD


def test_engine_severity_wiring_low(tmp_path: Path) -> None:
    """predict() routes the score through severity_band at the 2*tau edge."""
    engine = _engine(tmp_path / "wiring_low", MEDIUM_FLOOR - 1e-4)
    assert engine.predict({"f1": 1.0})["severity"] == "LOW"


def test_engine_severity_wiring_medium(tmp_path: Path) -> None:
    engine = _engine(tmp_path / "wiring_med", MEDIUM_FLOOR + 1e-4)
    assert engine.predict({"f1": 1.0})["severity"] == "MEDIUM"


def test_engine_severity_wiring_high(tmp_path: Path) -> None:
    engine = _engine(tmp_path / "wiring_high", HIGH_FLOOR + 1e-4)
    assert engine.predict({"f1": 1.0})["severity"] == "HIGH"


def test_engine_severity_wiring_critical(tmp_path: Path) -> None:
    engine = _engine(tmp_path / "wiring_crit", CRITICAL_FLOOR)
    assert engine.predict({"f1": 1.0})["severity"] == "CRITICAL"