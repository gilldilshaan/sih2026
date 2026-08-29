"""Model suite, training and evaluation helpers (v2).

All models consume the TRAIN-fitted FeaturePreprocessor output (median
imputation + all-NaN column drop), so preprocessing is provably fit only on
training data. Class imbalance is handled with class weights / scale-pos
weights — no resampling of time-series rows.
"""

from __future__ import annotations

import time
from dataclasses import dataclass

import numpy as np
import pandas as pd
from sklearn.ensemble import (
    ExtraTreesClassifier,
    GradientBoostingClassifier,
    HistGradientBoostingClassifier,
    RandomForestClassifier,
)
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from src.models.preprocess import FeaturePreprocessor

FEATURE_NAMES: list[str] = [
    "stage_lag_1h", "stage_lag_3h", "stage_lag_6h", "stage_lag_24h",
    "stage_delta_1h", "stage_delta_3h", "stage_delta_6h",
    "stage_roll_mean_6h", "stage_roll_std_6h", "stage_roll_max_6h",
    "stage_roll_mean_24h", "stage_roll_std_24h", "stage_roll_max_24h",
    "stage_roll_min_6h", "stage_roll_min_24h",
    "stage_roll_mean_168h", "stage_baseline_dev_168h", "stage_range_pos_720h",
    "rain_sum_1h", "rain_sum_3h", "rain_sum_6h", "rain_sum_12h", "rain_sum_24h",
    "rain_sum_48h", "rain_nan_count_24h", "rain_max_6h", "rain_max_3h",
    "rain_mean_intensity_3h", "rain_accel_3h",
    "discharge_lag_1h", "discharge_lag_6h", "discharge_delta_6h",
    "hour", "dayofweek", "month", "season", "is_monsoon",
]


def balanced_sample_weights(y: np.ndarray) -> np.ndarray:
    """n_samples / (n_classes · count(class)) per row — for estimators that
    take sample_weight instead of class_weight (GradientBoosting)."""
    counts = np.bincount(y.astype(int), minlength=2)
    n = len(y)
    weights = np.where(y == 1, n / (2.0 * max(counts[1], 1)), n / (2.0 * max(counts[0], 1)))
    return weights


@dataclass
class TrainedModel:
    name: str
    pipeline: object
    train_seconds: float = 0.0
    params: dict | None = None


def build_model_suite(
    seed: int, rf_estimators: int, spw: float, X_shape: tuple[int, int]
) -> dict[str, object]:
    """Instantiate the full comparison suite (unfitted). spw = scale_pos_weight
    for XGBoost."""
    n_features = X_shape[1]

    lr = Pipeline(
        [("scaler", StandardScaler()),
         ("clf", LogisticRegression(max_iter=2000, class_weight="balanced", random_state=seed))]
    )
    rf = RandomForestClassifier(
        n_estimators=rf_estimators, min_samples_leaf=5,
        class_weight="balanced_subsample", random_state=seed, n_jobs=-1,
    )
    et = ExtraTreesClassifier(
        n_estimators=rf_estimators, min_samples_leaf=5,
        class_weight="balanced", random_state=seed, n_jobs=-1,
    )
    hgb = HistGradientBoostingClassifier(
        max_iter=300, learning_rate=0.08, early_stopping=False,
        class_weight="balanced", random_state=seed,
    )
    gb = GradientBoostingClassifier(n_estimators=150, max_depth=3, learning_rate=0.08, random_state=seed)

    suite: dict[str, object] = {
        "logistic_regression": lr,
        "random_forest": rf,
        "extra_trees": et,
        "hist_gradient_boosting": hgb,
        "gradient_boosting": gb,
    }

    try:
        from xgboost import XGBClassifier

        suite["xgboost"] = XGBClassifier(
            n_estimators=400, max_depth=6, learning_rate=0.08,
            subsample=0.9, colsample_bytree=0.9, reg_lambda=1.0,
            scale_pos_weight=spw,
            tree_method="hist", random_state=seed, eval_metric="logloss", n_jobs=-1,
        )
    except ImportError:
        suite["xgboost_unavailable"] = "xgboost not installed"

    try:
        from lightgbm import LGBMClassifier

        suite["lightgbm"] = LGBMClassifier(
            n_estimators=400, learning_rate=0.08, num_leaves=63,
            class_weight="balanced", random_state=seed, n_jobs=-1, verbosity=-1,
        )
    except ImportError:
        suite["lightgbm_unavailable"] = "lightgbm not installed"

    _ = n_features  # shapes are validated by the estimators themselves
    return suite


def fit_model(name: str, pipeline: object, X_train: np.ndarray, y_train: np.ndarray) -> float:
    start = time.perf_counter()
    if name == "gradient_boosting":
        pipeline.fit(X_train, y_train, sample_weight=balanced_sample_weights(y_train))
    else:
        pipeline.fit(X_train, y_train)
    return time.perf_counter() - start


def predict_proba(pipeline: object, X: np.ndarray) -> np.ndarray:
    return pipeline.predict_proba(X)[:, 1]


def feature_importances(pipeline: object, names: list[str]) -> dict[str, float] | None:
    clf = pipeline
    if hasattr(pipeline, "named_steps"):
        clf = pipeline.named_steps.get("clf", None if not hasattr(pipeline, "feature_importances_") else pipeline)
    if clf is None and hasattr(pipeline, "feature_importances_"):
        clf = pipeline
    if clf is not None and hasattr(clf, "feature_importances_"):
        return dict(zip(names, map(float, clf.feature_importances_)))
    return None
