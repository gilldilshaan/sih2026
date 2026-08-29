"""Model artifact export (Phase 10).

Artifacts written to ml/artifacts/:
  model.joblib            — full inference bundle (pipeline + threshold + version)
  preprocessor.joblib     — the TRAIN-fitted FeaturePreprocessor
  feature_names.json      — ordered feature list used by the model
  model_metadata.json     — type, hyperparameters, dates, sizes, metrics, threshold
  model.onnx              — ONNX export when the toolchain supports the model
  station_thresholds.csv  — label thresholds (exported by train.py)
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier

from src.models.preprocess import FeaturePreprocessor
from src.utils.config import artifacts_dir

MODEL_VERSION = "flood-stage-exceedance-v2.0"


def export_model_bundle(
    pipeline: object,
    preprocessor: FeaturePreprocessor,
    threshold: float,
    model_name: str,
) -> Path:
    out = artifacts_dir() / "model.joblib"
    joblib.dump(
        {
            "pipeline": pipeline,
            "preprocessor": preprocessor,
            "decision_threshold": float(threshold),
            "model_name": model_name,
            "model_version": MODEL_VERSION,
            "trained_at": datetime.now(timezone.utc).isoformat(),
        },
        out,
    )
    return out


def export_preprocessor(preprocessor: FeaturePreprocessor) -> Path:
    out = artifacts_dir() / "preprocessor.joblib"
    joblib.dump(preprocessor, out)
    return out


def export_feature_names(names: list[str]) -> Path:
    out = artifacts_dir() / "feature_names.json"
    out.write_text(json.dumps({"feature_names": names, "count": len(names)}, indent=2), encoding="utf-8")
    return out


def export_metadata(
    model_name: str,
    hyperparameters: dict,
    threshold: float,
    training_rows: int,
    feature_count: int,
    metrics: dict,
    label_strategy: str,
    train_dates: dict,
    feature_names: list[str],
    train_seconds: float,
) -> Path:
    out = artifacts_dir() / "model_metadata.json"
    meta = {
        "model_name": model_name,
        "model_type": model_name,
        "version": MODEL_VERSION,
        "hazard": "FLOOD",
        "hyperparameters": hyperparameters,
        "decision_threshold": float(threshold),
        "training_rows": int(training_rows),
        "feature_count": int(feature_count),
        "features": feature_names,
        "metrics": metrics,
        "label_strategy": label_strategy,
        "train_dates": train_dates,
        "train_seconds": round(train_seconds, 2),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    out.write_text(json.dumps(meta, indent=2), encoding="utf-8")
    return out


def export_deployment_bundle(
    pipeline: object,
    preprocessor: "FeaturePreprocessor",
    threshold: float,
    model_name: str,
    out_dir: Path,
) -> Path:
    """Self-contained backend bundle: pickles ONLY sklearn classes.

    The custom FeaturePreprocessor is serialized as a plain state dict that
    the backend reconstructs at load time — no dependency on ml/ sources.
    """
    out_dir.mkdir(parents=True, exist_ok=True)
    bundle = {
        "pipeline": pipeline,
        "preprocessor_state": {
            "feature_names": preprocessor.feature_names,
            "kept_names": preprocessor.kept_names,
            "dropped_names": preprocessor.dropped_names,
            "medians": preprocessor.medians.tolist(),
        },
        "decision_threshold": float(threshold),
        "model_name": model_name,
        "model_version": MODEL_VERSION,
        "trained_at": datetime.now(timezone.utc).isoformat(),
    }
    out = out_dir / "model.joblib"
    joblib.dump(bundle, out)
    return out


def try_export_onnx(pipeline: object, model_name: str, n_features: int) -> tuple[bool, str, Path | None]:
    """Attempt ONNX export for the selected model; report honestly on failure."""
    from sklearn.ensemble import (
        ExtraTreesClassifier,
        GradientBoostingClassifier,
        HistGradientBoostingClassifier,
        RandomForestClassifier,
    )
    from sklearn.linear_model import LogisticRegression
    from sklearn.pipeline import Pipeline

    try:
        from skl2onnx import convert_sklearn
        from skl2onnx.common.data_types import FloatTensorType

        initial_type = [("input", FloatTensorType([None, n_features]))]
        onnx_model = convert_sklearn(
            pipeline,
            initial_types=initial_type,
            target_opset=12,
            options={id(pipeline): {"zipmap": False}},
        )
        out = artifacts_dir() / "model.onnx"
        with open(out, "wb") as fh:
            fh.write(onnx_model.SerializeToString())
        return True, "exported via skl2onnx", out
    except Exception as skl_exc:  # noqa: BLE001
        if isinstance(pipeline, (RandomForestClassifier, ExtraTreesClassifier,
                                 GradientBoostingClassifier, HistGradientBoostingClassifier,
                                 LogisticRegression, Pipeline)):
            return False, f"skl2onnx conversion failed: {skl_exc}", None
    try:
        import onnxmltools

        converter = {
            "xgboost": getattr(onnxmltools, "convert_xgboost", None),
            "lightgbm": getattr(onnxmltools, "convert_lightgbm", None),
        }.get(model_name)
        if converter is None:
            return False, f"No ONNX converter registered for {model_name}.", None
        onnx_model = converter(pipeline, target_opset={"": 12, "ai.onnx.ml": 3})
        out = artifacts_dir() / "model.onnx"
        onnxmltools.utils.save_model(onnx_model, str(out))
        return True, "exported via onnxmltools", out
    except Exception as exc:  # noqa: BLE001
        return False, f"ONNX conversion failed: {exc}", None


def verify_onnx_parity(onnx_path: Path, pipeline: object, preprocessor: FeaturePreprocessor,
                       X: np.ndarray) -> str:
    try:
        import onnxruntime as rt
    except ImportError:
        return "onnxruntime not installed — parity check skipped."
    try:
        X_pp = preprocessor.transform(X)
        expected = pipeline.predict_proba(X_pp)[:, 1]
        sess = rt.InferenceSession(str(onnx_path), providers=["CPUExecutionProvider"])
        input_name = sess.get_inputs()[0].name
        outputs = sess.run(None, {input_name: X_pp.astype(np.float32)})
        pred = outputs[1][:, 1] if len(outputs) > 1 else outputs[0].ravel()
        diff = float(np.max(np.abs(pred - expected)))
        return f"ONNX parity check: max |p_onnx − p_sklearn| = {diff:.2e} over {len(X)} samples."
    except Exception as exc:  # noqa: BLE001
        return f"ONNX parity check failed: {exc}"
