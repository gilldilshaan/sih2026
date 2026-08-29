"""Model bundle wrapper — loaded ONCE at service startup."""

from __future__ import annotations

import json
import logging
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd

from app.preprocess import FeaturePreprocessor

logger = logging.getLogger("sentinelgrid.predictor")


@dataclass
class StationInfo:
    datum: float
    label_threshold: float | None
    label_trained: bool
    state: str | None = None
    river: str | None = None
    basin: str | None = None
    latitude: float | None = None
    longitude: float | None = None


@dataclass
class LoadedModel:
    pipeline: Any
    preprocessor: Any
    feature_names: list[str]
    threshold: float
    model_name: str
    model_version: str
    default_threshold: float
    stations: dict[str, StationInfo] = field(default_factory=dict)


def load_model(artifacts_dir: Path, default_threshold_m: float) -> LoadedModel:
    logger.info("loading model artifacts from %s", artifacts_dir)
    bundle = joblib.load(artifacts_dir / "model.joblib")
    pipeline = bundle["pipeline"]

    # Reconstruct the preprocessor from its plain state dict — the artifact
    # contains only sklearn classes + JSON-safe state, no ml/-side classes.
    state = bundle["preprocessor_state"]
    preprocessor = FeaturePreprocessor()
    preprocessor.feature_names = list(state["feature_names"])
    preprocessor.kept_names = list(state["kept_names"])
    preprocessor.dropped_names = list(state["dropped_names"])
    preprocessor.medians = np.array(state["medians"], dtype=np.float64)

    feature_names = list(preprocessor.kept_names)
    metadata = json.loads((artifacts_dir / "model_metadata.json").read_text(encoding="utf-8"))

    thresholds_path = artifacts_dir / "station_thresholds.csv"
    stations: dict[str, StationInfo] = {}
    if thresholds_path.exists():
        thr = pd.read_csv(thresholds_path)
        for _, row in thr.iterrows():
            stations[str(row["station"])] = StationInfo(
                datum=float("nan"),  # datum comes from the station registry merge
                label_threshold=float(row["threshold"]),
                label_trained=True,
            )
    registry_path = Path(__file__).parent / "station_registry.json"
    if registry_path.exists():
        registry = json.loads(registry_path.read_text(encoding="utf-8"))
        for entry in registry.get("stations", []):
            sid = entry["station_id"]
            info = stations.get(
                sid,
                StationInfo(datum=entry.get("gauge_datum_m", 0.0),
                            label_threshold=None, label_trained=False),
            )
            info.datum = float(entry.get("gauge_datum_m") or 0.0)
            info.state = entry.get("state")
            info.river = entry.get("river")
            info.basin = entry.get("basin")
            info.latitude = entry.get("latitude")
            info.longitude = entry.get("longitude")
            if entry.get("label_threshold_m") is not None:
                info.label_threshold = float(entry["label_threshold_m"])
            stations[sid] = info
    else:
        logger.warning("station_registry.json not found — all stations treated as unknown")

    loaded = LoadedModel(
        pipeline=bundle["pipeline"],
        preprocessor=preprocessor,
        feature_names=feature_names,
        threshold=float(bundle["decision_threshold"]),
        model_name=bundle.get("model_name", metadata.get("model_name", "unknown")),
        model_version=bundle.get("model_version", metadata.get("version", "unknown")),
        default_threshold=default_threshold_m,
        stations=stations,
    )
    logger.info("model ready: %s v%s | %d features | %d registered stations | threshold %.4f",
                loaded.model_name, loaded.model_version, len(loaded.feature_names),
                len(loaded.stations), loaded.threshold)
    return loaded


def score(model: LoadedModel, features: dict[str, float], station_known: bool) -> dict[str, Any]:
    """Impute → predict → map to the API response fields."""
    X = np.array([[features.get(name, float("nan")) for name in model.feature_names]],
                 dtype=np.float64)
    X_pp = model.preprocessor.transform(X)
    proba = float(model.pipeline.predict_proba(X_pp)[0, 1])

    imputed = [
        name for name in model.feature_names
        if name not in features or np.isnan(features.get(name, float("nan")))
    ]

    if station_known:
        # Severity bands for stations with a trained label threshold. The
        # score is P(stage(t+6h) ≥ station θ) — an uncalibrated GBM score, so
        # these are OPERATIONAL presentation bands, not calibrated
        # probabilities:
        #   LOW/MEDIUM boundary = 2 × the trained alert threshold
        #     (bundle decision_threshold ≈ 0.047 → 0.094): below this the
        #     model is outside its own alert zone.
        #   HIGH = 0.35, CRITICAL = 0.70: inside the alert zone the training
        #     pool's alert precision plateaus around p ≥ 0.70 (precision among
        #     alerts rises from 0.12 @ 0.60 to 0.19+ @ 0.70–0.85), so 0.70
        #     marks the model's most-reliable alert region. The old 0.75
        #     CRITICAL edge was unreachable for realistic single-station
        #     inputs (empirical served maximum ≈ 0.73).
        p = proba
        risk_level = ("CRITICAL" if p >= 0.70 else
                      "HIGH" if p >= 0.35 else
                      "MEDIUM" if p >= 2 * model.threshold else "LOW")
    else:
        # Unknown station: threshold semantics differ (dataset-median datum /
        # threshold), so the score is reported as an indicative estimate.
        risk_level = "INDICATIVE"

    prediction = "HIGH_WATER_EVENT" if proba >= model.threshold else "NO_HIGH_WATER_EVENT"
    return {
        "probabilities": {
            "high_stage_event": round(proba, 4),
            "no_high_stage_event": round(1.0 - proba, 4),
        },
        "risk_score": round(proba, 4),
        "prediction": prediction,
        "risk_level": risk_level,
        "features_imputed": imputed,
    }
