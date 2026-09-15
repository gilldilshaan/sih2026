"""Experimental baseline training and evaluation pipeline for fire-environment dataset.

This is an experimental baseline separate from the existing production model.
It evaluates leakage-safe chronological splits and basic ML baselines.

Dataset: ml/data/processed/fire_environment_training_dataset.parquet

Splits (chronological, no overlap):
- Train: 2021-01-08 through 2023-12-31
- Validation: 2024-01-01 through 2024-12-31
- Test: 2025-01-01 through 2025-12-31

Features (numerical only, no date/lat/lon):
- ERA5 lag-1: tmean, tmax, wind, rain_1d, rain7d, rain30d, dry_spell, pe, evap
- Terrain: elevation_mean, elevation_min, elevation_max, elevation_range, slope

Target: fire occurrence label (binary)

Models:
- LogisticRegression (with class_weight='balanced', feature scaling)
- HistGradientBoostingClassifier (handles class imbalance via sample_weight)

Evaluation:
- Primary: PR-AUC / Average Precision
- Secondary: ROC-AUC, Precision, Recall, F1
- Calibration: Reliability curve
- Threshold selection: Validation set only, frozen before test evaluation

Outputs: ml/outputs/baseline/
"""

from __future__ import annotations

import json
import time
from pathlib import Path

import joblib
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    average_precision_score,
    confusion_matrix,
    f1_score,
    precision_recall_curve,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)
from sklearn.preprocessing import StandardScaler

# Random seed for reproducibility
RANDOM_SEED = 42
np.random.seed(RANDOM_SEED)

# Paths
DATASET_PATH = Path(__file__).resolve().parents[2] / "data" / "processed" / "fire_environment_training_dataset.parquet"
OUTPUT_DIR = Path(__file__).resolve().parents[2] / "outputs" / "baseline"

# Feature definitions (numerical only, no date/lat/lon)
ERA5_FEATURES = [
    "era5_tmean_lag1",
    "era5_tmax_lag1",
    "era5_wind_lag1",
    "era5_rain_1d_lag1",
    "era5_rain_7d",
    "era5_rain_30d",
    "era5_dry_spell",
    "era5_pe_lag1",
    "era5_evap_lag1",
]

TERRAIN_FEATURES = [
    "terrain_elevation_mean_m",
    "terrain_elevation_min_m",
    "terrain_elevation_max_m",
    "terrain_elevation_range_m",
    "terrain_slope_deg",
]

ALL_FEATURES = ERA5_FEATURES + TERRAIN_FEATURES


# ── helpers ────────────────────────────────────────────────────────────

def _load_dataset(path: Path) -> pd.DataFrame:
    """Load the unified dataset."""
    if not path.exists():
        raise FileNotFoundError(f"Dataset not found: {path}")
    df = pd.read_parquet(path)
    print(f"[data] loaded {len(df):,} rows, {len(df.columns)} columns", flush=True)
    return df


def _check_duplicates(df: pd.DataFrame) -> int:
    """Check for duplicate (lat_cell, lon_cell, date) rows."""
    dups = df.duplicated(subset=["lat_cell", "lon_cell", "date"]).sum()
    if dups > 0:
        print(f"[warn] {dups:,} duplicate (lat_cell, lon_cell, date) rows found", flush=True)
    else:
        print("[data] no duplicate (lat_cell, lon_cell, date) rows", flush=True)
    return dups


def _check_missing(df: pd.DataFrame, features: list[str]) -> dict[str, int]:
    """Report missing values per feature."""
    missing = {}
    for f in features:
        if f in df.columns:
            mc = df[f].isna().sum()
            missing[f] = int(mc)
            if mc > 0:
                print(f"[data] {f}: {mc:,} missing ({100*mc/len(df):.1f}%)", flush=True)
    return missing


def _drop_missing_rows(df: pd.DataFrame, features: list[str]) -> tuple[pd.DataFrame, int]:
    """Drop rows where any required feature is missing."""
    mask = df[features].notna().all(axis=1)
    removed = len(df) - mask.sum()
    if removed > 0:
        print(f"[data] dropping {removed:,} rows with missing features", flush=True)
    return df[mask], removed


def _split_chronological(df: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """Split into train/val/test using chronological dates.
    
    Train: 2021-01-08 through 2023-12-31
    Val:   2024-01-01 through 2024-12-31
    Test:  2025-01-01 through 2025-12-31
    """
    train = df[df.date.dt.year <= 2023]
    val = df[df.date.dt.year == 2024]
    test = df[df.date.dt.year == 2025]
    
    print(f"[split] train: {len(train):,} rows ({train.date.min().date()} to {train.date.max().date()})", flush=True)
    print(f"[split] val:   {len(val):,} rows ({val.date.min().date()} to {val.date.max().date()})", flush=True)
    print(f"[split] test:  {len(test):,} rows ({test.date.min().date()} to {test.date.max().date()})", flush=True)
    
    # Verify no overlap
    assert len(set(train.date) & set(val.date)) == 0, "Train/val date overlap"
    assert len(set(train.date) & set(test.date)) == 0, "Train/test date overlap"
    assert len(set(val.date) & set(test.date)) == 0, "Val/test date overlap"
    
    return train, val, test


def _prepare_features(df: pd.DataFrame, features: list[str]) -> tuple[pd.DataFrame, pd.Series]:
    """Extract features and target."""
    X = df[features].copy()
    y = df["label"].copy()
    
    # Convert to float32 to save memory
    for c in X.columns:
        X[c] = pd.to_numeric(X[c], downcast='float')
    
    y = y.astype('int8')
    
    print(f"[features] X shape: {X.shape}, y shape: {y.shape}", flush=True)
    print(f"[features] X dtypes:\n{X.dtypes.value_counts()}", flush=True)
    print(f"[features] y distribution: {y.value_counts().to_dict()}", flush=True)
    
    return X, y


def _train_logistic_regression(X_train: pd.DataFrame, y_train: pd.Series) -> tuple[LogisticRegression, StandardScaler]:
    """Train LogisticRegression with class weighting and feature scaling."""
    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    
    model = LogisticRegression(
        penalty='l2',
        C=1.0,
        solver='lbfgs',
        max_iter=1000,
        random_state=RANDOM_SEED,
        class_weight='balanced',
        n_jobs=-1,
    )
    
    print("[lr] training LogisticRegression...", flush=True)
    t0 = time.perf_counter()
    model.fit(X_train_scaled, y_train)
    elapsed = time.perf_counter() - t0
    print(f"[lr] trained in {elapsed:.1f}s", flush=True)
    
    return model, scaler


def _train_gradient_boosting(X_train: pd.DataFrame, y_train: pd.Series) -> HistGradientBoostingClassifier:
    """Train HistGradientBoostingClassifier with sample weights for imbalance."""
    # Compute sample weights inversely proportional to class frequencies
    n_pos = y_train.sum()
    n_neg = len(y_train) - n_pos
    weight_pos = n_neg / len(y_train)
    weight_neg = n_pos / len(y_train)
    sample_weight = np.where(y_train == 1, weight_pos, weight_neg)
    
    model = HistGradientBoostingClassifier(
        max_iter=200,
        learning_rate=0.05,
        max_depth=6,
        min_samples_leaf=20,
        l2_regularization=0.1,
        random_state=RANDOM_SEED,
        verbose=0,
    )
    
    print("[gb] training HistGradientBoostingClassifier...", flush=True)
    t0 = time.perf_counter()
    model.fit(X_train, y_train, sample_weight=sample_weight)
    elapsed = time.perf_counter() - t0
    print(f"[gb] trained in {elapsed:.1f}s", flush=True)
    
    return model


def _evaluate_model(model, X: pd.DataFrame, y: pd.Series, set_name: str) -> dict:
    """Evaluate model on given set and return metrics."""
    y_pred_proba = model.predict_proba(X)[:, 1]
    
    metrics = {
        "rows": int(len(X)),
        "positives": int(y.sum()),
        "prevalence_pct": round(float(y.mean() * 100), 2),
    }
    
    # Primary metric: PR-AUC
    metrics["pr_auc"] = round(float(average_precision_score(y, y_pred_proba)), 4)
    
    # Secondary metrics at 0.5 threshold
    y_pred_05 = (y_pred_proba >= 0.5).astype(int)
    metrics["precision_05"] = round(float(precision_score(y, y_pred_05)), 4)
    metrics["recall_05"] = round(float(recall_score(y, y_pred_05)), 4)
    metrics["f1_05"] = round(float(recall_score(y, y_pred_05)), 4)
    
    # ROC-AUC
    metrics["roc_auc"] = round(float(roc_auc_score(y, y_pred_proba)), 4)
    
    # Confusion matrix at 0.5
    tn, fp, fn, tp = confusion_matrix(y, y_pred_05).ravel()
    metrics["confusion_matrix"] = {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)}
    
    return metrics


def _select_threshold(model, X_val: pd.DataFrame, y_val: pd.Series, criterion: str = "f1") -> float:
    """Select optimal threshold on validation set.
    
    criterion: 'f1', 'precision', or 'recall'
    """
    y_pred_proba = model.predict_proba(X_val)[:, 1]
    
    thresholds = np.linspace(0.01, 0.99, 99)
    best_score = -1.0
    best_thresh = 0.5
    
    for thresh in thresholds:
        y_pred = (y_pred_proba >= thresh).astype(int)
        if criterion == "f1":
            score = f1_score(y_val, y_pred)
        elif criterion == "precision":
            score = precision_score(y_val, y_pred)
        elif criterion == "recall":
            score = recall_score(y_val, y_pred)
        else:
            raise ValueError(f"Unknown criterion: {criterion}")
        
        if score > best_score:
            best_score = score
            best_thresh = float(thresh)
    
    print(f"[threshold] selected {criterion.upper()} threshold: {best_thresh:.3f} (val {criterion}={best_score:.4f})", flush=True)
    return best_thresh


def _evaluate_at_threshold(model, X: pd.DataFrame, y: pd.Series, threshold: float) -> dict:
    """Evaluate model at fixed threshold."""
    y_pred_proba = model.predict_proba(X)[:, 1]
    y_pred = (y_pred_proba >= threshold).astype(int)
    
    metrics = {
        "threshold": round(float(threshold), 4),
        "precision": round(float(precision_score(y, y_pred)), 4),
        "recall": round(float(recall_score(y, y_pred)), 4),
        "f1": round(float(f1_score(y, y_pred)), 4),
    }
    
    tn, fp, fn, tp = confusion_matrix(y, y_pred).ravel()
    metrics["confusion_matrix"] = {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)}
    
    return metrics


def _plot_pr_curve(y_true: pd.Series, y_pred_proba: np.ndarray, path: Path):
    """Generate PR curve plot."""
    precision, recall, _ = precision_recall_curve(y_true, y_pred_proba)
    ap = average_precision_score(y_true, y_pred_proba)
    
    plt.figure(figsize=(8, 6))
    plt.plot(recall, precision, label=f'PR curve (AP={ap:.3f})')
    plt.xlabel('Recall')
    plt.ylabel('Precision')
    plt.title('Precision-Recall Curve')
    plt.legend()
    plt.grid(True)
    plt.tight_layout()
    plt.savefig(path)
    plt.close()
    print(f"[plots] saved PR curve to {path}", flush=True)


def _plot_roc_curve(y_true: pd.Series, y_pred_proba: np.ndarray, path: Path):
    """Generate ROC curve plot."""
    fpr, tpr, _ = roc_curve(y_true, y_pred_proba)
    roc_auc = roc_auc_score(y_true, y_pred_proba)
    
    plt.figure(figsize=(8, 6))
    plt.plot(fpr, tpr, label=f'ROC curve (AUC={roc_auc:.3f})')
    plt.plot([0, 1], [0, 1], 'k--', label='Random')
    plt.xlabel('False Positive Rate')
    plt.ylabel('True Positive Rate')
    plt.title('ROC Curve')
    plt.legend()
    plt.grid(True)
    plt.tight_layout()
    plt.savefig(path)
    plt.close()
    print(f"[plots] saved ROC curve to {path}", flush=True)


def _plot_calibration_curve(y_true: pd.Series, y_pred_proba: np.ndarray, path: Path):
    """Generate calibration/reliability curve."""
    from sklearn.calibration import calibration_curve
    
    prob_true, prob_pred = calibration_curve(y_true, y_pred_proba, n_bins=20)
    
    plt.figure(figsize=(8, 6))
    plt.plot(prob_pred, prob_true, marker='o', label='Model')
    plt.plot([0, 1], [0, 1], 'k--', label='Perfectly calibrated')
    plt.xlabel('Mean predicted probability')
    plt.ylabel('Fraction of positives')
    plt.title('Calibration Curve')
    plt.legend()
    plt.grid(True)
    plt.tight_layout()
    plt.savefig(path)
    plt.close()
    print(f"[plots] saved calibration curve to {path}", flush=True)


def _plot_feature_importance(model, feature_names: list[str], path: Path):
    """Generate feature importance plot for tree-based models."""
    if hasattr(model, 'feature_importances_'):
        importances = model.feature_importances_
        indices = np.argsort(importances)[::-1]
        
        plt.figure(figsize=(10, 6))
        plt.title('Feature Importances')
        plt.bar(range(len(indices)), importances[indices], align='center')
        plt.xticks(range(len(indices)), [feature_names[i] for i in indices], rotation=90)
        plt.tight_layout()
        plt.savefig(path)
        plt.close()
        print(f"[plots] saved feature importance to {path}", flush=True)
    else:
        print("[warn] model has no feature_importances_ attribute", flush=True)


def _save_metrics(metrics: dict, path: Path):
    """Save metrics as JSON."""
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(metrics, f, indent=1)
    print(f"[output] saved metrics to {path}", flush=True)


# ── main pipeline ────────────────────────────────────────────────────────

def main() -> int:
    t0_total = time.perf_counter()
    
    # ── 0) setup ────────────────────────────────────────────────────────
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    print("=" * 80, flush=True)
    print("BASELINE FIRE-ENVIRONMENT TRAINING PIPELINE", flush=True)
    print("=" * 80, flush=True)
    print(f"[config] random seed: {RANDOM_SEED}", flush=True)
    print(f"[config] dataset: {DATASET_PATH}", flush=True)
    print(f"[config] output dir: {OUTPUT_DIR}", flush=True)
    print(f"[config] features: {len(ALL_FEATURES)} total", flush=True)
    print(f"  ERA5: {len(ERA5_FEATURES)}", flush=True)
    print(f"  Terrain: {len(TERRAIN_FEATURES)}", flush=True)
    print()
    
    # ── 1) load dataset ─────────────────────────────────────────────────
    df = _load_dataset(DATASET_PATH)
    
    # ── 2) check data quality ──────────────────────────────────────────
    _check_duplicates(df)
    missing = _check_missing(df, ALL_FEATURES)
    
    # Drop rows with missing features (first baseline experiment)
    df_clean, removed = _drop_missing_rows(df, ALL_FEATURES)
    if removed > 0:
        print(f"[data] removed {removed:,} rows with missing features", flush=True)
    
    # ── 3) chronological split ────────────────────────────────────────
    train, val, test = _split_chronological(df_clean)
    
    # ── 4) prepare features and target ──────────────────────────────────
    X_train, y_train = _prepare_features(train, ALL_FEATURES)
    X_val, y_val = _prepare_features(val, ALL_FEATURES)
    X_test, y_test = _prepare_features(test, ALL_FEATURES)
    
    # Verify no leakage: test set should be strictly later than train/val
    # We need to check on the cleaned dataframes that still have date
    assert val.date.min() > train.date.max(), "Val dates overlap or precede train"
    assert test.date.min() > train.date.max(), "Test dates overlap or precede train"
    assert test.date.min() > val.date.min(), "Test dates precede val"
    print("[leakage] chronological splits verified: no overlap, no future leakage", flush=True)
    print()
    
    # ── 5) train models ─────────────────────────────────────────────────
    # Logistic Regression
    model_lr, scaler_lr = _train_logistic_regression(X_train, y_train)
    
    # Gradient Boosting
    model_gb = _train_gradient_boosting(X_train, y_train)
    
    # ── 6) evaluate on validation set ────────────────────────────────────
    print("=" * 80, flush=True)
    print("VALIDATION SET EVALUATION", flush=True)
    print("=" * 80, flush=True)
    
    # Evaluate both models at 0.5 threshold
    metrics_lr_val = _evaluate_model(model_lr, X_val, y_val, "val")
    metrics_gb_val = _evaluate_model(model_gb, X_val, y_val, "val")
    
    print(f"[val] LogisticRegression PR-AUC: {metrics_lr_val['pr_auc']:.4f}", flush=True)
    print(f"[val] HistGradientBoosting PR-AUC: {metrics_gb_val['pr_auc']:.4f}", flush=True)
    print()
    
    # Select threshold on validation set (frozen before test evaluation)
    threshold = _select_threshold(model_gb, X_val, y_val, criterion="f1")
    
    # ── 7) evaluate on test set at frozen threshold ─────────────────────
    print("=" * 80, flush=True)
    print("TEST SET EVALUATION (THRESHOLD FROZEN FROM VALIDATION)", flush=True)
    print("=" * 80, flush=True)
    
    metrics_lr_test = _evaluate_at_threshold(model_lr, X_test, y_test, threshold)
    metrics_gb_test = _evaluate_at_threshold(model_gb, X_test, y_test, threshold)
    
    print(f"[test] LogisticRegression at threshold {threshold:.3f}: F1={metrics_lr_test['f1']:.4f}", flush=True)
    print(f"[test] HistGradientBoosting at threshold {threshold:.3f}: F1={metrics_gb_test['f1']:.4f}", flush=True)
    print()
    
    # ── 8) generate plots ───────────────────────────────────────────────
    print("=" * 80, flush=True)
    print("GENERATING PLOTS", flush=True)
    print("=" * 80, flush=True)
    
    # PR and ROC curves for the best model (Gradient Boosting)
    y_pred_proba_gb = model_gb.predict_proba(X_test)[:, 1]
    _plot_pr_curve(y_test, y_pred_proba_gb, OUTPUT_DIR / "precision_recall_curve.png")
    _plot_roc_curve(y_test, y_pred_proba_gb, OUTPUT_DIR / "roc_curve.png")
    _plot_calibration_curve(y_test, y_pred_proba_gb, OUTPUT_DIR / "calibration_curve.png")
    _plot_feature_importance(model_gb, ALL_FEATURES, OUTPUT_DIR / "feature_importance.png")
    
    # ── 9) save models and artifacts ────────────────────────────────────
    print("=" * 80, flush=True)
    print("SAVING MODELS AND ARTIFACTS", flush=True)
    print("=" * 80, flush=True)
    
    # Save Logistic Regression
    joblib.dump({
        "model": model_lr,
        "scaler": scaler_lr,
        "features": ALL_FEATURES,
        "threshold": threshold,
        "random_seed": RANDOM_SEED,
    }, OUTPUT_DIR / "logistic_regression.joblib")
    print(f"[output] saved LogisticRegression to {OUTPUT_DIR / 'logistic_regression.joblib'}", flush=True)
    
    # Save Gradient Boosting
    joblib.dump({
        "model": model_gb,
        "features": ALL_FEATURES,
        "threshold": threshold,
        "random_seed": RANDOM_SEED,
    }, OUTPUT_DIR / "gradient_boosting.joblib")
    print(f"[output] saved HistGradientBoosting to {OUTPUT_DIR / 'gradient_boosting.joblib'}", flush=True)
    
    # Save feature importance CSV
    if hasattr(model_gb, 'feature_importances_'):
        fi = pd.DataFrame({
            "feature": ALL_FEATURES,
            "importance": model_gb.feature_importances_,
        }).sort_values("importance", ascending=False)
        fi.to_csv(OUTPUT_DIR / "feature_importance.csv", index=False)
        print(f"[output] saved feature importance to {OUTPUT_DIR / 'feature_importance.csv'}", flush=True)
    
    # Save split summary
    split_summary = {
        "train": {
            "rows": int(len(X_train)),
            "positives": int(y_train.sum()),
            "prevalence_pct": round(float(y_train.mean() * 100), 2),
        },
        "val": {
            "rows": int(len(X_val)),
            "positives": int(y_val.sum()),
            "prevalence_pct": round(float(y_val.mean() * 100), 2),
        },
        "test": {
            "rows": int(len(X_test)),
            "positives": int(y_test.sum()),
            "prevalence_pct": round(float(y_test.mean() * 100), 2),
        },
    }
    
    # Save metrics for both models
    metrics_all = {
        "dataset": str(DATASET_PATH),
        "features": ALL_FEATURES,
        "threshold": round(float(threshold), 4),
        "threshold_selection_criterion": "f1",
        "models": {
            "logistic_regression": metrics_lr_test,
            "gradient_boosting": metrics_gb_test,
        },
        "validation_metrics": {
            "logistic_regression": metrics_lr_val,
            "gradient_boosting": metrics_gb_val,
        },
        "split_summary": split_summary,
        "missing_rows_removed": int(removed),
        "missing_features": missing,
        "leakage_check": "chronological splits verified: no overlap, no future leakage",
        "runtime_seconds": round(time.perf_counter() - t0_total, 1),
    }
    
    _save_metrics(metrics_all, OUTPUT_DIR / "metrics.json")
    
    # Save split summary separately
    with open(OUTPUT_DIR / "split_summary.json", 'w', encoding='utf-8') as f:
        json.dump(split_summary, f, indent=1)
    print(f"[output] saved split summary to {OUTPUT_DIR / 'split_summary.json'}", flush=True)
    
    # ── 10) final summary ──────────────────────────────────────────────
    print("=" * 80, flush=True)
    print("EXPERIMENT COMPLETE", flush=True)
    print("=" * 80, flush=True)
    print(f"[summary] train/val/test rows: {split_summary['train']['rows']:,} / {split_summary['val']['rows']:,} / {split_summary['test']['rows']:,}", flush=True)
    print(f"[summary] positives: train={split_summary['train']['positives']:,} ({split_summary['train']['prevalence_pct']}%), "
          f"val={split_summary['val']['positives']:,} ({split_summary['val']['prevalence_pct']}%), "
          f"test={split_summary['test']['positives']:,} ({split_summary['test']['prevalence_pct']}%)", flush=True)
    print(f"[summary] selected threshold: {threshold:.4f} (from validation F1 maximization)", flush=True)
    print(f"[summary] test F1: LR={metrics_lr_test['f1']:.4f}, GB={metrics_gb_test['f1']:.4f}", flush=True)
    print(f"[summary] outputs saved to: {OUTPUT_DIR}", flush=True)
    print()
    
    return 0


if __name__ == "__main__":
    raise SystemExit(main())