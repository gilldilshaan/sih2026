"""Rigorous feature ablation study for fire-occurrence model.

This script evaluates whether new ERA5-Land environmental and SRTM terrain
features provide incremental predictive value over a CALENDAR+SPATIAL baseline.

The unified dataset does NOT contain the original production model features.
Instead, we construct a CALENDAR_SPATIAL baseline directly from available
index/date columns.

DO NOT modify production code or artifacts.
All outputs go to ml/outputs/fire_ablation/

Splits (chronological, no overlap):
- Train: 2021-01-08 through 2023-12-31
- Validation: 2024-01-01 through 2024-12-31
- Test: 2025-01-01 through 2025-12-31

Feature Groups:
- CALENDAR_SPATIAL: Cyclic month/day features + spatial coordinates derived from lat_cell/lon_cell
- ERA5: ERA5 environmental features (tmean, tmax, wind, rain_1d, rain7d, rain30d, dry_spell, pe, evap)
- TERRAIN: Terrain features (elevation_mean, elevation_min, elevation_max, elevation_range, slope)

Experiments:
A. calendar_spatial: Calendar + spatial coordinates only
B. era5_only: ERA5 features only
C. terrain_only: Terrain features only
D. calendar_spatial_era5: Calendar + spatial + all ERA5 features
E. calendar_spatial_terrain: Calendar + spatial + terrain features
F. combined: Calendar + spatial + ERA5 + terrain

Model: HistGradientBoostingClassifier with identical hyperparameters across experiments
Threshold: Best F1 on validation (frozen before test evaluation)
Evaluation: PR-AUC (primary), ROC-AUC, Precision, Recall, F1

Missing Data: Use ONE common complete-case dataset across all experiments
"""

from __future__ import annotations

import json
import time
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.metrics import (
    average_precision_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)

# Random seed for reproducibility
RANDOM_SEED = 42
np.random.seed(RANDOM_SEED)

# Paths
UNIFIED_DATASET = Path(__file__).resolve().parents[2] / "data" / "processed" / "fire_environment_training_dataset.parquet"
OUTPUT_DIR = Path(__file__).resolve().parents[2] / "outputs" / "fire_ablation"

# Calendar + Spatial baseline features (constructed from available data)
CALENDAR_SPATIAL = [
    "month_sin",
    "month_cos",
    "doy_sin",
    "doy_cos",
    "lat",
    "lon",
]

# ERA5 environmental features (from unified dataset)
ERA5 = [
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

# Terrain features (from unified dataset)
TERRAIN = [
    "terrain_elevation_mean_m",
    "terrain_elevation_min_m",
    "terrain_elevation_max_m",
    "terrain_elevation_range_m",
    "terrain_slope_deg",
]

# All features
ALL_FEATURES = CALENDAR_SPATIAL + ERA5 + TERRAIN


def _load_and_validate_dataset(path: Path) -> pd.DataFrame:
    """Load unified dataset and validate required columns exist."""
    if not path.exists():
        raise FileNotFoundError(f"Unified dataset not found: {path}")
    
    df = pd.read_parquet(path)
    print(f"[data] loaded {len(df):,} rows, {len(df.columns)} columns", flush=True)
    
    # Validate required columns exist
    required = ['date', 'label', 'lat_cell', 'lon_cell']
    missing = [col for col in required if col not in df.columns]
    if missing:
        raise RuntimeError(f"Required columns missing: {missing}")
    
    # Check for ERA5 and terrain features
    era5_missing = [col for col in ERA5 if col not in df.columns]
    terrain_missing = [col for col in TERRAIN if col not in df.columns]
    
    if era5_missing:
        raise RuntimeError(f"ERA5 features missing: {era5_missing}")
    if terrain_missing:
        raise RuntimeError(f"Terrain features missing: {terrain_missing}")
    
    print("[data] all required features present", flush=True)
    return df


def _construct_calendar_spatial_features(df: pd.DataFrame) -> pd.DataFrame:
    """Construct calendar and spatial features from date and grid indices.
    
    Creates:
    - month_sin, month_cos: cyclic month encoding
    - doy_sin, doy_cos: cyclic day-of-year encoding
    - lat, lon: spatial coordinates derived from lat_cell, lon_cell
    """
    print("[features] constructing calendar and spatial features...", flush=True)
    
    # Cyclic calendar features
    df = df.copy()
    df["month_sin"] = np.sin(2 * np.pi * df["date"].dt.month / 12).round(4)
    df["month_cos"] = np.cos(2 * np.pi * df["date"].dt.month / 12).round(4)
    df["doy_sin"] = np.sin(2 * np.pi * df["date"].dt.dayofyear / 365.25).round(4)
    df["doy_cos"] = np.cos(2 * np.pi * df["date"].dt.dayofyear / 365.25).round(4)
    
    # Jharkhand pilot bbox (matches the national-view scope)
    LAT0, LAT1 = 21.95, 25.35
    LON0, LON1 = 83.30, 87.95
    CELL = 0.1
    
    # Derive lat/lon coordinates from cell indices
    df["lat"] = LAT0 + (df["lat_cell"] + 0.5) * CELL
    df["lon"] = LON0 + (df["lon_cell"] + 0.5) * CELL
    
    print(f"[features] calendar_spatial features constructed", flush=True)
    return df


def _get_common_complete_case_mask(df: pd.DataFrame, required_features: list[str]) -> pd.Series:
    """Get mask for rows with no missing values in required features.
    
    This ensures all experiments use identical examples.
    """
    print(f"[data] checking for missing values in {len(required_features)} features...", flush=True)
    
    missing_counts = {}
    for f in required_features:
        if f in df.columns:
            mc = df[f].isna().sum()
            missing_counts[f] = int(mc)
            if mc > 0:
                print(f"[data] {f}: {mc:,} missing ({100*mc/len(df):.1f}%)", flush=True)
    
    # Create mask: all required features must be non-null
    mask = df[required_features].notna().all(axis=1)
    removed = len(df) - mask.sum()
    
    print(f"[data] common complete-case filtering: removed {removed:,} rows", flush=True)
    print(f"[data] final common dataset: {mask.sum():,} rows ({100*mask.sum()/len(df):.1f}% of original)", flush=True)
    
    return mask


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
    """Extract features and target.
    
    Converts to float32 to save memory.
    """
    X = df[features].copy()
    y = df["label"].copy()
    
    # Convert to float32
    for c in X.columns:
        X[c] = pd.to_numeric(X[c], downcast='float')
    
    y = y.astype('int8')
    
    print(f"[features] X shape: {X.shape}, y shape: {y.shape}", flush=True)
    print(f"[features] y distribution: {y.value_counts().to_dict()}", flush=True)
    
    return X, y


def _train_model(X_train: pd.DataFrame, y_train: pd.Series) -> HistGradientBoostingClassifier:
    """Train HistGradientBoostingClassifier with identical hyperparameters.
    
    Uses sample weights to handle class imbalance consistently.
    """
    # Compute sample weights inversely proportional to class frequencies
    n_pos = y_train.sum()
    n_neg = len(y_train) - n_pos
    weight_pos = n_neg / len(y_train)
    weight_neg = n_pos / len(y_train)
    sample_weight = np.where(y_train == 1, weight_pos, weight_neg)
    
    model = HistGradientBoostingClassifier(
        max_iter=300,
        learning_rate=0.08,
        max_depth=None,
        max_leaf_nodes=31,
        min_samples_leaf=40,
        l2_regularization=1.0,
        random_state=RANDOM_SEED,
    )
    
    print("[model] training HistGradientBoostingClassifier...", flush=True)
    t0 = time.perf_counter()
    model.fit(X_train, y_train, sample_weight=sample_weight)
    elapsed = time.perf_counter() - t0
    print(f"[model] trained in {elapsed:.1f}s", flush=True)
    
    return model


def _evaluate_model(model, X: pd.DataFrame, y: pd.Series) -> dict:
    """Evaluate model and return ALL metrics.
    
    Always computes PR-AUC and ROC-AUC from probabilities.
    """
    y_pred_proba = model.predict_proba(X)[:, 1]
    
    metrics = {
        "rows": int(len(X)),
        "positives": int(y.sum()),
        "prevalence_pct": round(float(y.mean() * 100), 2),
        "pr_auc": round(float(average_precision_score(y, y_pred_proba)), 4),
        "roc_auc": round(float(roc_auc_score(y, y_pred_proba)), 4),
    }
    
    return metrics


def _select_threshold(model, X_val: pd.DataFrame, y_val: pd.Series) -> float:
    """Select optimal threshold on validation set using F1 maximization."""
    y_pred_proba = model.predict_proba(X_val)[:, 1]
    
    thresholds = np.linspace(0.05, 0.95, 181)
    best_score = -1.0
    best_thresh = 0.5
    
    for t in thresholds:
        y_pred = (y_pred_proba >= t).astype(int)
        f1 = f1_score(y_val, y_pred)
        if f1 > best_score:
            best_score = f1
            best_thresh = float(t)
    
    print(f"[threshold] selected F1 threshold: {best_thresh:.3f} (val F1={best_score:.4f})", flush=True)
    return best_thresh


def _evaluate_at_threshold(model, X: pd.DataFrame, y: pd.Series, threshold: float) -> dict:
    """Evaluate model at fixed threshold.
    
    Returns metrics computed at the frozen threshold.
    """
    y_pred_proba = model.predict_proba(X)[:, 1]
    y_pred = (y_pred_proba >= threshold).astype(int)
    
    metrics = {
        "threshold": round(float(threshold), 4),
        "precision": round(float(precision_score(y, y_pred)), 4),
        "recall": round(float(recall_score(y, y_pred)), 4),
        "f1": round(float(f1_score(y, y_pred)), 4),
        "pr_auc": round(float(average_precision_score(y, y_pred_proba)), 4),
        "roc_auc": round(float(roc_auc_score(y, y_pred_proba)), 4),
    }
    
    tn, fp, fn, tp = confusion_matrix(y, y_pred).ravel()
    metrics["confusion_matrix"] = {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)}
    
    return metrics


def _calculate_permutation_importance(model, X: pd.DataFrame, y: pd.Series) -> pd.DataFrame:
    """Calculate permutation importance on validation data."""
    from sklearn.inspection import permutation_importance
    
    # Sample validation set for efficiency (max 100k rows)
    if len(X) > 100_000:
        sample_idx = np.random.choice(len(X), 100_000, replace=False)
        X_sample = X.iloc[sample_idx]
        y_sample = y.iloc[sample_idx]
        print(f"[importance] sampling {len(X_sample):,} rows for permutation importance", flush=True)
    else:
        X_sample = X
        y_sample = y
    
    print(f"[importance] calculating permutation importance...", flush=True)
    t0 = time.perf_counter()
    
    result = permutation_importance(
        model, X_sample, y_sample, n_repeats=5, random_state=RANDOM_SEED,
        n_jobs=-1, scoring='average_precision'
    )
    
    elapsed = time.perf_counter() - t0
    print(f"[importance] completed in {elapsed:.1f}s", flush=True)
    
    # Create DataFrame with feature names and importance
    fi = pd.DataFrame({
        "feature": X.columns,
        "importance": result.importances_mean,
        "std": result.importances_std,
    }).sort_values("importance", ascending=False)
    
    return fi


def _save_experiment_outputs(experiment_name: str, model, X_train: pd.DataFrame, 
                             X_val: pd.DataFrame, y_val: pd.Series, X_test: pd.DataFrame, 
                             y_test: pd.Series, features: list[str], threshold: float,
                             metrics_val: dict, metrics_test: dict, fi: pd.DataFrame):
    """Save all outputs for a single experiment."""
    exp_dir = OUTPUT_DIR / experiment_name
    exp_dir.mkdir(parents=True, exist_ok=True)
    
    # Save model
    joblib.dump({
        "model": model,
        "features": features,
        "threshold": threshold,
        "random_seed": RANDOM_SEED,
    }, exp_dir / "model.joblib")
    
    # Save validation and test metrics
    with open(exp_dir / "metrics.json", 'w', encoding='utf-8') as f:
        json.dump({"validation": metrics_val, "test": metrics_test}, f, indent=1)
    
    # Save feature importance
    fi.to_csv(exp_dir / "feature_importance.csv", index=False)
    
    print(f"[output] saved {experiment_name} outputs to {exp_dir}", flush=True)


# ── main ablation study ────────────────────────────────────────────────────

def main() -> int:
    t0_total = time.perf_counter()
    
    # ── 0) setup ────────────────────────────────────────────────────────
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    print("=" * 80, flush=True)
    print("FIRE MODEL FEATURE ABLATION STUDY", flush=True)
    print("=" * 80, flush=True)
    print(f"[config] random seed: {RANDOM_SEED}", flush=True)
    print(f"[config] unified dataset: {UNIFIED_DATASET}", flush=True)
    print(f"[config] output dir: {OUTPUT_DIR}", flush=True)
    print()
    
    # ── 1) load and validate dataset ────────────────────────────────────
    df = _load_and_validate_dataset(UNIFIED_DATASET)
    
    # ── 2) construct calendar_spatial baseline features ────────────────
    df = _construct_calendar_spatial_features(df)
    
    # ── 3) common complete-case filtering ──────────────────────────────
    # For primary ablation, require ALL features to be present
    common_mask = _get_common_complete_case_mask(df, ALL_FEATURES)
    df_common = df[common_mask].copy()
    
    print()
    print("=" * 80, flush=True)
    print("COMMON DATASET STATISTICS (used by all experiments)", flush=True)
    print("=" * 80, flush=True)
    print(f"Total rows before filtering: {len(df):,}", flush=True)
    print(f"Rows removed: {len(df) - len(df_common):,}", flush=True)
    print(f"Final common dataset: {len(df_common):,} rows ({100*len(df_common)/len(df):.1f}%)", flush=True)
    print()
    print(f"Label distribution in common dataset:", flush=True)
    print(df_common.label.value_counts(), flush=True)
    print()
    
    # ── 4) chronological split ────────────────────────────────────────
    train, val, test = _split_chronological(df_common)
    
    # ── 5) define experiments ─────────────────────────────────────────
    experiments = {
        "calendar_spatial": {
            "name": "calendar_spatial",
            "description": "Calendar + spatial coordinates only",
            "features": CALENDAR_SPATIAL,
        },
        "era5_only": {
            "name": "era5_only",
            "description": "ERA5 environmental features only",
            "features": ERA5,
        },
        "terrain_only": {
            "name": "terrain_only",
            "description": "Terrain features only",
            "features": TERRAIN,
        },
        "calendar_spatial_era5": {
            "name": "calendar_spatial_era5",
            "description": "Calendar + spatial + all ERA5 features",
            "features": CALENDAR_SPATIAL + ERA5,
        },
        "calendar_spatial_terrain": {
            "name": "calendar_spatial_terrain",
            "description": "Calendar + spatial + terrain features",
            "features": CALENDAR_SPATIAL + TERRAIN,
        },
        "combined": {
            "name": "combined",
            "description": "All available features",
            "features": ALL_FEATURES,
        },
    }
    
    print()
    print("=" * 80, flush=True)
    print("EXPERIMENTS DEFINED", flush=True)
    print("=" * 80, flush=True)
    for name, cfg in experiments.items():
        print(f"{name:30s} ({len(cfg['features'])} features): {cfg['description']}", flush=True)
    print()
    
    # ── 6) run experiments ──────────────────────────────────────────────
    results = {}
    
    for exp_name, exp_cfg in experiments.items():
        print("=" * 80, flush=True)
        print(f"RUNNING EXPERIMENT: {exp_name.upper()}", flush=True)
        print("=" * 80, flush=True)
        print(f"[exp] features: {len(exp_cfg['features'])} total", flush=True)
        print(f"  Calendar/Spatial: {len([f for f in exp_cfg['features'] if f in CALENDAR_SPATIAL])}", flush=True)
        print(f"  ERA5: {len([f for f in exp_cfg['features'] if f in ERA5])}", flush=True)
        print(f"  Terrain: {len([f for f in exp_cfg['features'] if f in TERRAIN])}", flush=True)
        print()
        
        # Prepare features and target
        X_train, y_train = _prepare_features(train, exp_cfg['features'])
        X_val, y_val = _prepare_features(val, exp_cfg['features'])
        X_test, y_test = _prepare_features(test, exp_cfg['features'])
        
        # Train model
        model = _train_model(X_train, y_train)
        
        # Evaluate on validation (probabilities for PR-AUC/ROC-AUC)
        metrics_val = _evaluate_model(model, X_val, y_val)
        print(f"[val] PR-AUC: {metrics_val['pr_auc']:.4f}, ROC-AUC: {metrics_val['roc_auc']:.4f}", flush=True)
        
        # Select threshold on validation
        threshold = _select_threshold(model, X_val, y_val)
        
        # Evaluate on test at frozen threshold
        metrics_test = _evaluate_at_threshold(model, X_test, y_test, threshold)
        print(f"[test] F1: {metrics_test['f1']:.4f}, Precision: {metrics_test['precision']:.4f}, Recall: {metrics_test['recall']:.4f}", flush=True)
        print()
        
        # Calculate permutation importance only for combined model
        fi = pd.DataFrame()
        if exp_name == "combined":
            fi = _calculate_permutation_importance(model, X_val, y_val)
        
        # Save experiment outputs
        _save_experiment_outputs(
            exp_name, model, X_train, X_val, y_val, X_test, y_test,
            exp_cfg['features'], threshold, metrics_val, metrics_test, fi
        )
        
        # Store results for comparison
        results[exp_name] = {
            "config": exp_cfg,
            "features": exp_cfg['features'],
            "threshold": threshold,
            "metrics_val": metrics_val,
            "metrics_test": metrics_test,
            "fi": fi,
        }
    
    # ── 7) generate comparison metrics ────────────────────────────────────
    print()
    print("=" * 80, flush=True)
    print("GENERATING COMPARISON METRICS", flush=True)
    print("=" * 80, flush=True)
    
    comparison = []
    
    for exp_name, res in results.items():
        cfg = res['config']
        test_metrics = res['metrics_test']
        
        row = {
            "experiment": exp_name,
            "feature_groups": (
                "CALENDAR_SPATIAL" if any(f in CALENDAR_SPATIAL for f in cfg['features']) else ""
            ) + (
                " + ERA5" if any(f in ERA5 for f in cfg['features']) else ""
            ) + (
                " + TERRAIN" if any(f in TERRAIN for f in cfg['features']) else ""
            ).strip(),
            "n_features": len(cfg['features']),
            "pr_auc": test_metrics['pr_auc'],
            "roc_auc": test_metrics['roc_auc'],
            "precision": test_metrics['precision'],
            "recall": test_metrics['recall'],
            "f1": test_metrics['f1'],
            "threshold": test_metrics['threshold'],
        }
        comparison.append(row)
    
    # Sort by PR-AUC descending
    comparison.sort(key=lambda x: x['pr_auc'], reverse=True)
    
    # Save comparison
    with open(OUTPUT_DIR / "metrics_comparison.json", 'w', encoding='utf-8') as f:
        json.dump(comparison, f, indent=1)
    
    # Save as CSV
    pd.DataFrame(comparison).to_csv(OUTPUT_DIR / "metrics_comparison.csv", index=False)
    print(f"[output] saved metrics comparison to {OUTPUT_DIR / 'metrics_comparison.json'}", flush=True)
    print(f"[output] saved metrics comparison to {OUTPUT_DIR / 'metrics_comparison.csv'}", flush=True)
    print()
    
    # Print comparison table
    print("=" * 80, flush=True)
    print("ABLATION RESULTS SUMMARY", flush=True)
    print("=" * 80, flush=True)
    print(f"{'Experiment':<30} {'Features':<30} {'PR-AUC':<10} {'ROC-AUC':<10} {'F1':<8} {'Threshold':<12}")
    print("-" * 80, flush=True)
    for row in comparison:
        print(f"{row['experiment']:<30} {row['feature_groups']:<30} "
              f"{row['pr_auc']:<10.4f} {row['roc_auc']:<10.4f} {row['f1']:<8.4f} {row['threshold']:<12.4f}", flush=True)
    print()
    
    # ── 8) feature importance for combined model ─────────────────────────
    print("=" * 80, flush=True)
    print("TOP FEATURES FROM COMBINED MODEL", flush=True)
    print("=" * 80, flush=True)
    
    fi_combined = results["combined"]["fi"]
    print(f"[importance] top 10 features by permutation importance:", flush=True)
    print()
    print(f"{'Rank':<6} {'Feature':<40} {'Importance':<12} {'Family':<15}")
    print("-" * 80, flush=True)
    
    for rank, (_, row) in enumerate(fi_combined.head(10).iterrows(), 1):
        feature = row['feature']
        importance = row['importance']
        std = row['std']
        
        if feature in CALENDAR_SPATIAL:
            family = "CALENDAR_SPATIAL"
        elif feature in ERA5:
            family = "ERA5"
        elif feature in TERRAIN:
            family = "TERRAIN"
        else:
            family = "UNKNOWN"
        
        print(f"{rank:<6} {feature:<40} {importance:<12.6f} ({std:.6f}) {family:<15}", flush=True)
    print()
    
    # Save feature importance
    fi_combined.to_csv(OUTPUT_DIR / "feature_importance_combined.csv", index=False)
    print(f"[output] saved combined feature importance to {OUTPUT_DIR / 'feature_importance_combined.csv'}", flush=True)
    print()
    
    # ── 9) final summary and recommendation ──────────────────────────────
    print("=" * 80, flush=True)
    print("FINAL SCIENTIFIC CONCLUSION", flush=True)
    print("=" * 80, flush=True)
    
    # Find best model by PR-AUC
    best_exp = max(comparison, key=lambda x: x['pr_auc'])
    baseline_exp = next(r for r in comparison if r['experiment'] == 'calendar_spatial')
    
    delta_pr_auc = best_exp['pr_auc'] - baseline_exp['pr_auc']
    
    print(f"Calendar/Spatial baseline PR-AUC: {baseline_exp['pr_auc']:.4f}", flush=True)
    print(f"Best model PR-AUC:                {best_exp['pr_auc']:.4f}", flush=True)
    print(f"Δ PR-AUC:                         {delta_pr_auc:+.4f}", flush=True)
    print()
    
    # Determine recommendation
    if delta_pr_auc <= 0.01:
        recommendation = "A. KEEP CALENDAR_SPATIAL BASELINE"
        reason = "New features do not provide meaningful improvement (ΔPR-AUC ≤ 0.01)."
    elif delta_pr_auc < 0.03:
        recommendation = "B. ADD SELECTED FEATURES"
        reason = "Small improvement (0.01 < ΔPR-AUC < 0.03) — consider only specific feature families."
    else:
        recommendation = "C. UPGRADE TO COMBINED MODEL"
        reason = "Clear and meaningful improvement (ΔPR-AUC ≥ 0.03)."
    
    print("RECOMMENDATION:", flush=True)
    print(f"  {recommendation}", flush=True)
    print(f"  Reason: {reason}", flush=True)
    print()
    
    # Save experiment config
    config_out = {
        "ablation_study": {
            "random_seed": RANDOM_SEED,
            "unified_dataset_rows": int(len(df)),
            "common_dataset_rows": int(len(df_common)),
            "calendar_spatial_features": CALENDAR_SPATIAL,
            "era5_features": ERA5,
            "terrain_features": TERRAIN,
            "experiments": list(experiments.keys()),
            "best_experiment": best_exp['experiment'],
            "best_pr_auc": best_exp['pr_auc'],
            "baseline_pr_auc": baseline_exp['pr_auc'],
            "delta_pr_auc": delta_pr_auc,
            "recommendation": recommendation,
            "recommendation_reason": reason,
        },
        "model_hyperparameters": {
            "model_type": "HistGradientBoostingClassifier",
            "max_iter": 300,
            "learning_rate": 0.08,
            "max_leaf_nodes": 31,
            "min_samples_leaf": 40,
            "l2_regularization": 1.0,
            "random_state": RANDOM_SEED,
            "class_weighting": "sample_weight inversely proportional to class frequencies",
        },
        "leakage_checks": "chronological splits verified: no overlap, no future leakage",
        "common_complete_case_filtering": "all experiments use identical rows",
        "runtime_seconds": round(time.perf_counter() - t0_total, 1),
    }
    
    with open(OUTPUT_DIR / "experiment_config.json", 'w', encoding='utf-8') as f:
        json.dump(config_out, f, indent=1)
    
    with open(OUTPUT_DIR / "dataset_summary.json", 'w', encoding='utf-8') as f:
        json.dump({
            "unified_dataset_rows": int(len(df)),
            "common_dataset_rows": int(len(df_common)),
            "positives_pct": round(float(df.label.mean() * 100), 2),
            "common_positives_pct": round(float(df_common.label.mean() * 100), 2),
            "date_range": [str(df.date.min().date()), str(df.date.max().date())],
            "grid_definition": {
                "bbox": [21.95, 25.35, 83.30, 87.95],
                "cell_size_deg": 0.1,
            },
            "common_dataset_splits": {
                "train": {"rows": int(len(train)), "positives": int(train.label.sum()), "prevalence_pct": round(float(train.label.mean() * 100), 2)},
                "val": {"rows": int(len(val)), "positives": int(val.label.sum()), "prevalence_pct": round(float(val.label.mean() * 100), 2)},
                "test": {"rows": int(len(test)), "positives": int(test.label.sum()), "prevalence_pct": round(float(test.label.mean() * 100), 2)},
            }
        }, f, indent=1)
    
    print("=" * 80, flush=True)
    print("ABLATION STUDY COMPLETE", flush=True)
    print("=" * 80, flush=True)
    print(f"[summary] outputs saved to: {OUTPUT_DIR}", flush=True)
    print(f"[summary] runtime: {config_out['runtime_seconds']:.1f}s", flush=True)
    print()
    print("Next steps:", flush=True)
    print("  - Review metrics in ml/outputs/fire_ablation/", flush=True)
    print("  - Examine feature importance to understand which new features matter", flush=True)
    print("  - Consider whether the improvement justifies the added complexity", flush=True)
    print()
    
    return 0


if __name__ == "__main__":
    raise SystemExit(main())