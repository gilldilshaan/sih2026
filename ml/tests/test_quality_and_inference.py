"""Quality-cleaning and inference-interface tests."""

from __future__ import annotations

import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import pytest

from src.inference.predict import InferenceEngine, InferenceInputError
from src.models.preprocess import FeaturePreprocessor
from src.preprocessing.quality import clean_rainfall

FEATURES = ["f1", "f2", "f3"]


class FakePipeline:
    """Module-level so joblib can serialize it."""

    def predict_proba(self, X):
        return np.array([[0.2, 0.8]] * len(X))


def _engine(tmp_path: Path, features: list[str]) -> InferenceEngine:
    tmp_path.mkdir(parents=True, exist_ok=True)
    pre = FeaturePreprocessor().fit(np.full((5, len(features)), np.nan), features)
    joblib.dump(pre, tmp_path / "preprocessor.joblib")
    joblib.dump(
        {"pipeline": FakePipeline(), "decision_threshold": 0.5,
         "model_name": "test", "model_version": "test"},
        tmp_path / "model.joblib",
    )
    with open(tmp_path / "model_metadata.json", "w", encoding="utf-8") as fh:
        json.dump({"features": features, "model_name": "test"}, fh)
    return InferenceEngine(tmp_path)


def test_negative_rainfall_masked_not_dropped() -> None:
    df = pd.DataFrame(
        {
            "station": ["A"] * 4,
            "time": pd.to_datetime(
                ["2024-06-01 01:00", "2024-06-01 02:00", "2024-06-01 03:00", "2024-06-01 04:00"]
            ),
            "value": [1.0, -0.2, np.nan, 3.0],
        }
    )
    out, rep = clean_rainfall(df, "test")
    assert rep.negative_rainfall == 1
    assert len(out) == 4
    assert out.loc[out["time"] == pd.Timestamp("2024-06-01 02:00"), "value"].isna().all()


def test_duplicate_station_time_removed() -> None:
    df = pd.DataFrame(
        {
            "station": ["A", "A", "A"],
            "time": pd.to_datetime(["2024-06-01 01:00"] * 2 + ["2024-06-01 02:00"]),
            "value": [1.0, 2.0, 3.0],
        }
    )
    out, rep = clean_rainfall(df, "test")
    assert rep.duplicate_station_time == 1
    assert len(out) == 2


def test_missing_features_raise_structured_error(tmp_path: Path) -> None:
    engine = _engine(tmp_path / "strict", FEATURES)
    with pytest.raises(InferenceInputError) as exc:
        engine.predict({"f1": 1.0})
    assert set(exc.value.missing) == {"f2", "f3"}


def test_missing_features_raise_structured_error(tmp_path: Path) -> None:
    """Spec Phase 10: missing features → structured error, never a fabricated prediction."""
    engine = _engine(tmp_path / "strict", FEATURES)
    with pytest.raises(InferenceInputError) as exc:
        engine.predict({"f1": 1.0})
    assert set(exc.value.missing) == {"f2", "f3"}


def test_preprocessor_imputes_missing_values(tmp_path: Path) -> None:
    """The preprocessor itself median-imputes (train-fitted) — unit-level check."""
    X = np.array(
        [[1.0, 2.0, 3.0], [1.0, np.nan, 4.0], [1.0, 6.0, np.nan]], dtype=np.float64
    )
    pre = FeaturePreprocessor().fit(X, ["f1", "f2", "f3"])
    X_t = pre.transform(np.array([[1.0, np.nan, np.nan]]))
    assert not np.isnan(X_t).any()
    assert X_t[0, 1] == pytest.approx(4.0)  # nan-median of f2 column = 4.0


def test_output_schema(tmp_path: Path) -> None:
    engine = _engine(tmp_path / "schema", FEATURES)
    result = engine.predict({f: 1.0 for f in FEATURES})
    assert {"hazard", "risk_score", "severity", "model_version"} <= set(result)
    assert result["hazard"] == "FLOOD"
