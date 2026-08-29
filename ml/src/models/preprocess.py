"""Feature preprocessor — fitted on TRAINING data only.

Responsibilities:
  1. drop feature columns that are entirely NaN in training (e.g. a
     discharge join with no station overlap)
  2. median-impute remaining missing values (medians from training data)

Every model in the suite consumes the same preprocessed matrix, and the
fitted preprocessor is exported alongside the model so inference applies
identical transformations.
"""

from __future__ import annotations

import numpy as np


class FeaturePreprocessor:
    def __init__(self) -> None:
        self.feature_names: list[str] = []
        self.kept_names: list[str] = []
        self.dropped_names: list[str] = []
        self.medians: np.ndarray | None = None

    def fit(self, X: np.ndarray, names: list[str]) -> "FeaturePreprocessor":
        self.feature_names = list(names)
        keep = ~np.all(np.isnan(X), axis=0)
        self.dropped_names = [n for n, k in zip(names, keep) if not k]
        self.kept_names = [n for n, k in zip(names, keep) if k]
        X_kept = X[:, keep]
        medians = np.nanmedian(X_kept, axis=0) if X_kept.size else np.array([])
        self.medians = np.where(np.isnan(medians), 0.0, medians)
        return self

    def transform(self, X: np.ndarray) -> np.ndarray:
        if self.medians is None:
            raise RuntimeError("FeaturePreprocessor must be fitted before transform().")
        if X.shape[1] == len(self.feature_names):
            # Full-width matrix: apply the all-NaN column drop first.
            keep = [name in set(self.kept_names) for name in self.feature_names]
            X_kept = X[:, keep]
        elif X.shape[1] == len(self.kept_names):
            # Already restricted to kept features.
            X_kept = X
        else:
            raise ValueError(
                f"expected {len(self.feature_names)} or {len(self.kept_names)} "
                f"features, got {X.shape[1]}"
            )
        return np.where(np.isnan(X_kept), self.medians, X_kept)

    def fit_transform(self, X: np.ndarray, names: list[str]) -> np.ndarray:
        return self.fit(X, names).transform(X)
