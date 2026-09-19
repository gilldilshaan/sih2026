"""Edge inference engine for the flood stage-exceedance model (v2).

Works fully offline: loads model.joblib + preprocessor.joblib +
model_metadata.json and maps P(event) to an operational severity band.
No LLM, no network.
"""

from __future__ import annotations

import json
import joblib
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np


class InferenceInputError(ValueError):
    """Raised when required features are absent or invalid — never fabricate
    a prediction. `missing` carries the offending feature names."""

    def __init__(self, problems: "str | list[str]") -> None:
        if isinstance(problems, str):
            problems = [problems]
        self.missing = list(problems)
        super().__init__("input validation failed: " + "; ".join(self.missing))


def severity_band(p_event: float, threshold: float) -> str:
    """Operational mapping from P(high-stage event at t+H).

    Bands mirror backend/app/predictor.py score() and the ESP32
    (esp32/src/flood_model.c) so every runtime maps the score identically:
        p ≥ 0.70 → CRITICAL
        p ≥ 0.35 → HIGH
        p ≥ 2 × decision_threshold → MEDIUM
        else     → LOW
    """
    if p_event >= 0.70:
        return "CRITICAL"
    if p_event >= 0.35:
        return "HIGH"
    if p_event >= 2.0 * threshold:
        return "MEDIUM"
    return "LOW"


class InferenceEngine:
    def __init__(self, artifacts_dir: Path) -> None:
        bundle = joblib.load(artifacts_dir / "model.joblib")
        self.pipeline = bundle["pipeline"]
        self.threshold = float(bundle["decision_threshold"])
        self.model_name = bundle["model_name"]
        self.model_version = bundle["model_version"]
        self.preprocessor = joblib.load(artifacts_dir / "preprocessor.joblib")
        with open(artifacts_dir / "model_metadata.json", "r", encoding="utf-8") as fh:
            self.metadata = json.load(fh)

    def features_used(self, record: dict[str, Any]) -> dict[str, float]:
        """Only features listed in model metadata are required; features
        dropped at training time (all-NaN joins) are irrelevant here.

        Non-numeric and non-finite values (NaN/inf from broken sensors) are
        rejected with a structured error — never silently imputed or passed
        through to the model.
        """
        required = self.metadata["features"]
        values: dict[str, float] = {}
        missing: list[str] = []
        invalid: list[str] = []
        nonfinite: list[str] = []
        for name in required:
            v = record.get(name, None)
            if v is None:
                missing.append(name)
                continue
            try:
                fv = float(v)
            except (TypeError, ValueError):
                invalid.append(name)
                continue
            if not np.isfinite(fv):
                nonfinite.append(name)
                continue
            values[name] = fv
        if missing or invalid or nonfinite:
            detail = []
            if missing:
                detail.append(f"missing: {', '.join(missing)}")
            if invalid:
                detail.append(f"non-numeric: {', '.join(invalid)}")
            if nonfinite:
                detail.append(f"non-finite: {', '.join(nonfinite)}")
            error = InferenceInputError("; ".join(detail))
            error.missing = missing + invalid + nonfinite  # type: ignore[attr-defined]
            raise error
        return values

    def predict(self, record: dict[str, Any]) -> dict[str, Any]:
        values = self.features_used(record)
        ordered = self.metadata["features"]
        X = np.array([[values.get(name, float("nan")) for name in ordered]], dtype=np.float64)
        X_pp = self.preprocessor.transform(X)
        p_event = float(self.pipeline.predict_proba(X_pp)[0, 1])
        return {
            "hazard": "FLOOD",
            "risk_score": round(p_event, 4),
            "severity": severity_band(p_event, self.threshold),
            "alert_triggered": p_event >= self.threshold,
            "model_version": self.model_version,
            "decision_threshold": self.threshold,
            "confidence_note": "risk_score is P(stage exceedance at t+H); the model is not calibrated — treat as a risk indicator, not a calibrated probability.",
            "features_used": {k: round(v, 4) for k, v in values.items()},
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
