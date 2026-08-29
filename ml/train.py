"""End-to-end training pipeline (v2) — Subernarekha flood stage-exceedance.

Flow:
  load → quality → chronological split → station thresholds (train-only)
  → labels → FeaturePreprocessor (fit on train only)
  → 7-model screening → RandomizedSearchCV tuning of the top-2
  → validation comparison → selection (PR-AUC primary)
  → figures (incl permutation importance) → artifact export → reports.

The 2025 test year is never touched here; run evaluate.py afterwards.
"""

from __future__ import annotations

import json
import time
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.inspection import permutation_importance
from sklearn.model_selection import RandomizedSearchCV, TimeSeriesSplit

from src.evaluation import metrics as M
from src.evaluation import plots as P
from src.evaluation.metrics import evaluate, select_threshold_recall_weighted
from src.features.build import feature_catalog_markdown, feature_names
from src.features.dataset import build_canonical_dataset
from src.labeling.threshold import assign_labels, fit_station_thresholds
from src.models.export import (
    export_feature_names,
    export_metadata,
    export_model_bundle,
    export_preprocessor,
    try_export_onnx,
    verify_onnx_parity,
)
from src.models.preprocess import FeaturePreprocessor
from src.models.train import (
    build_model_suite,
    fit_model,
    predict_proba,
)
from src.split import chronological_split
from src.utils.config import artifacts_dir, figures_dir, load_config, reports_dir


def _spw(y: np.ndarray) -> float:
    pos = max(int(y.sum()), 1)
    return max(len(y) - pos, 1) / pos


SEARCH_SPACES: dict[str, dict] = {
    "random_forest": {
        "n_estimators": [150, 250, 400, 600],
        "max_depth": [None, 10, 14, 18],
        "min_samples_leaf": [2, 5, 10, 20],
        "max_features": ["sqrt", 0.4, 0.7],
    },
    "extra_trees": {
        "n_estimators": [150, 250, 400, 600],
        "max_depth": [None, 10, 14, 18],
        "min_samples_leaf": [2, 5, 10, 20],
        "max_features": ["sqrt", 0.4, 0.7],
    },
    "xgboost": {
        "n_estimators": [200, 400, 600],
        "max_depth": [4, 6, 8],
        "learning_rate": [0.03, 0.08, 0.15],
        "subsample": [0.8, 0.9, 1.0],
        "colsample_bytree": [0.7, 0.9, 1.0],
        "reg_lambda": [0.5, 1.0, 2.0],
    },
    "lightgbm": {
        "n_estimators": [200, 400, 600],
        "num_leaves": [31, 63, 127],
        "learning_rate": [0.03, 0.08, 0.15],
        "subsample": [0.8, 0.9, 1.0],
        "colsample_bytree": [0.7, 0.9, 1.0],
        "reg_lambda": [0.5, 1.0, 2.0],
    },
    "hist_gradient_boosting": {
        "max_iter": [200, 300, 500],
        "learning_rate": [0.03, 0.08, 0.15],
        "max_leaf_nodes": [15, 31, 63],
        "l2_regularization": [0.0, 0.5, 1.0],
    },
}


def main() -> int:
    cfg = load_config()
    started = datetime.now(timezone.utc)
    print(f"[train] started {started:%Y-%m-%d %H:%M:%SZ}")
    print(f"[train] basin file: {cfg.basin_file.name}")

    # ── 1. Canonical dataset ──────────────────────────────────────────────
    df, quality_reports, fusion = build_canonical_dataset(cfg)
    print(
        f"[train] WL rows={fusion.wl_rows:,} stations={fusion.wl_stations} · "
        f"rain rows={fusion.rain_rows:,} gauges={fusion.rain_stations} · "
        f"matched name={fusion.matched_by_name} distance={fusion.matched_by_distance} "
        f"unmatched={fusion.unmatched}"
    )

    # ── 2. Chronological split (before any label statistics!) ────────────
    train, val, test, split_meta = chronological_split(df, cfg)
    for name in ("train", "validation", "test"):
        print(f"[train] {name}: {split_meta[name]['start']} → {split_meta[name]['end']} ({split_meta[name]['rows']} rows)")

    # ── 3. Station thresholds from TRAIN only, then labels everywhere ────
    thresholds, excluded_stations = fit_station_thresholds(train, cfg.stage_quantile)
    thresholds.to_csv(artifacts_dir() / "station_thresholds.csv", index=False)
    excluded_stations.to_csv(artifacts_dir() / "station_thresholds_excluded.csv", index=False)
    print(
        f"[train] stage thresholds (P{cfg.stage_quantile * 100:.0f} train): "
        f"{thresholds['threshold'].min():.2f}…{thresholds['threshold'].max():.2f} m — "
        f"{len(thresholds)} eligible, {len(excluded_stations)} excluded"
    )

    labeled = {
        name: assign_labels(part, thresholds)
        for name, part in (("train", train), ("validation", val), ("test", test))
    }
    train, val, test = labeled["train"], labeled["validation"], labeled["test"]
    for name, part in labeled.items():
        dist = part["label"].value_counts().to_dict()
        print(f"[train] {name} labels: 1={dist.get(1, 0):,} 0={dist.get(0, 0):,}")

    # ── 4. Preprocessing (fit on TRAIN only) + matrices ──────────────────
    names = feature_names()
    X_tr_raw, y_tr = make_raw(train, names)
    X_va_raw, y_va = make_raw(val, names)
    pre = FeaturePreprocessor().fit(X_tr_raw, names)
    print(f"[train] preprocessor: kept {len(pre.kept_names)}, dropped all-NaN {pre.dropped_names}")
    X_tr = pre.transform(X_tr_raw)
    X_va = pre.transform(X_va_raw)

    # ── 5. Model screening ────────────────────────────────────────────────
    suite = build_model_suite(cfg.seed, cfg.rf_estimators, _spw(y_tr), X_tr.shape)
    val_results: dict[str, dict] = {}
    fitted: dict[str, object] = {}
    for name, pipeline in suite.items():
        if isinstance(pipeline, str):
            print(f"[train] {name}: {pipeline}")
            continue
        secs = fit_model(name, pipeline, X_tr, y_tr)
        proba = predict_proba(pipeline, X_va)
        m = evaluate(y_va, proba, 0.5)
        val_results[name] = {
            "pr_auc": m.pr_auc, "roc_auc": m.roc_auc, "f1": m.f1,
            "precision": m.precision, "recall": m.recall, "accuracy": m.accuracy,
            "fn": m.fn, "fp": m.fp, "fnr": m.fnr, "train_seconds": round(secs, 2),
        }
        fitted[name] = pipeline
        print(
            f"[train] {name:24s} PR-AUC={m.pr_auc:.3f} R={m.recall:.3f} P={m.precision:.3f} "
            f"F1={m.f1:.3f} ({secs:.1f}s)"
        )

    # ── 6. Hyperparameter optimization of the top-2 screening models ─────
    rankings = sorted(
        (n for n in val_results if n in SEARCH_SPACES),
        key=lambda n: -val_results[n]["pr_auc"],
    )
    tuned_names = rankings[:2]
    tuned_params: dict[str, dict] = {}
    tuned_seconds: dict[str, float] = {}
    for name in tuned_names:
        print(f"[train] tuning {name} (RandomizedSearchCV, 15 iter × TimeSeriesSplit(4))…")
        spw = _spw(y_tr) if name == "xgboost" else None
        suite = build_model_suite(cfg.seed, cfg.rf_estimators, _spw(y_tr), X_tr.shape)
        base = suite[name]
        if spw is not None and hasattr(base, "scale_pos_weight"):
            base.set_params(scale_pos_weight=spw)
        search = RandomizedSearchCV(
            base,
            SEARCH_SPACES[name],
            n_iter=15,
            cv=TimeSeriesSplit(n_splits=4),
            scoring="average_precision",
            random_state=cfg.seed,
            n_jobs=-1,
            refit=True,
        )
        t0 = time.perf_counter()
        search.fit(X_tr, y_tr)
        tuned_seconds[name] = time.perf_counter() - t0
        proba = predict_proba(search.best_estimator_, X_va)
        m = evaluate(y_va, proba, 0.5)
        val_results[name] = {
            "pr_auc": m.pr_auc, "roc_auc": m.roc_auc, "f1": m.f1,
            "precision": m.precision, "recall": m.recall, "accuracy": m.accuracy,
            "fn": m.fn, "fp": m.fp, "fnr": m.fnr,
            "train_seconds": round(tuned_seconds[name], 2), "tuned": True,
        }
        fitted[name] = search.best_estimator_
        tuned_params[name] = {k: v for k, v in search.best_params_.items()}
        print(
            f"[train] {name} (tuned) PR-AUC={m.pr_auc:.3f} R={m.recall:.3f} P={m.precision:.3f} "
            f"F1={m.f1:.3f} best_params={tuned_params[name]}"
        )

    # ── 7. Selection (PR-AUC primary) + threshold (F2 on validation) ─────
    best_name = max(val_results, key=lambda n: val_results[n]["pr_auc"])
    best_pipeline = fitted[best_name]
    best_proba = predict_proba(best_pipeline, X_va)
    best_thr, scan = select_threshold_recall_weighted(y_va, best_proba, beta=2.0)
    best_m = evaluate(y_va, best_proba, best_thr)
    print(f"[train] selected {best_name} @ thr {best_thr:.3f} (val F1 {best_m.f1:.3f}, R {best_m.recall:.3f})")

    figures = [figures_dir() / "class_distribution.png"]
    figures.append(P.class_distribution(y_va, "Validation class distribution"))
    figures.append(P.confusion_matrix_fig(y_va, best_proba, best_thr))
    figures.append(P.pr_fig(y_va, best_proba))
    figures.append(P.roc_fig(y_va, best_proba))
    figures.append(P.calibration_fig(y_va, best_proba))

    # Permutation importance (validation subsample — honest, model-agnostic)
    imp_note = ""
    try:
        rng = np.random.RandomState(cfg.seed)
        sub = rng.choice(len(X_va), size=min(20_000, len(X_va)), replace=False)
        pi = permutation_importance(
            best_pipeline, X_va[sub], y_va[sub], n_repeats=5,
            scoring="average_precision", random_state=cfg.seed, n_jobs=-1,
        )
        kept_names = pre.kept_names
        importances = dict(zip(kept_names, map(float, pi.importances_mean)))
        figures.append(P.importance_fig(importances, best_name))
        imp_note = "permutation importance (validation subsample)"
    except Exception as exc:  # noqa: BLE001
        try:
            from src.models.train import feature_importances

            importances = feature_importances(best_pipeline, pre.kept_names)
            if importances:
                figures.append(P.importance_fig(importances, best_name))
            imp_note = f"native importances (permutation failed: {exc})"
        except Exception as exc2:  # noqa: BLE001
            imp_note = f"importances unavailable: {exc2}"
    print(f"[train] importance source: {imp_note}")

    # ── 8. Artifacts ──────────────────────────────────────────────────────
    export_model_bundle(best_pipeline, pre, best_thr, best_name)
    export_preprocessor(pre)
    export_feature_names(pre.kept_names)
    hyperparams = {
        k: (v if isinstance(v, (int, float, str, bool, type(None))) else str(v))
        for k, v in getattr(best_pipeline, "get_params", lambda: {})().items()
    }
    meta_path = export_metadata(
        best_name,
        hyperparams,
        best_thr,
        training_rows=len(train),
        feature_count=len(pre.kept_names),
        metrics=selected_metrics(val_results, best_name, best_m),
        label_strategy=(
            f"station-specific stage (WL − gauge zero) exceedance at t+{cfg.horizon_hours}h; "
            f"θ = P{cfg.stage_quantile * 100:.0f} of train-period stages per station"
        ),
        train_dates=split_meta,
        feature_names=pre.kept_names,
        train_seconds=val_results[best_name].get("train_seconds", 0.0),
    )
    onnx_ok, onnx_msg, _onnx_path = try_export_onnx(best_pipeline, best_name, len(pre.kept_names))
    print(f"[train] artifacts exported; ONNX: {onnx_msg}")

    # ── 9. Reports ────────────────────────────────────────────────────────
    reports = reports_dir()
    df_out = df.copy()
    df_out.to_parquet(artifacts_dir() / "training_dataset.parquet", index=False)
    (reports / "feature_catalog.md").write_text(feature_catalog_markdown(), encoding="utf-8")

    q_lines = ["# Data Quality Report", "", f"_Generated {datetime.now(timezone.utc):%Y-%m-%d %H:%M UTC}_", ""]
    for name, rep in quality_reports.items():
        q_lines.append(rep.as_markdown())
        q_lines.append("")
    if fusion.rain_match_report:
        q_lines += ["## Rain-gauge matching (WL station ← rain gauge)", ""]
        q_lines += [f"- {line}" for line in fusion.rain_match_report]
    (reports / "data_quality_report.md").write_text("\n".join(q_lines), encoding="utf-8")

    total_events = {k: int(v["label"].sum()) for k, v in labeled.items()}
    labeling = f"""# Labeling Strategy

_Generated {datetime.now(timezone.utc):%Y-%m-%d %H:%M UTC} — numbers computed from the actual data._

## Available labels

**None.** The CWC telemetry exports contain measurement columns only. There
are no official warning-level, danger-level, or event-flag columns (verified
by schema audit). External CWC danger-level tables were not available.

## Chosen method — station-specific stage exceedance (proxy)

* `stage = water level − RL_of_zeroGauge`
* `θ_station = P{cfg.stage_quantile * 100:.0f}(stage)` on the **training period only**
* `label(t) = 1 ⇔ stage(t + {cfg.horizon_hours}h) ≥ θ_station`

## Justification

1. CWC gauges observe flood-relevant high stages; the top
   {100 * (1 - cfg.stage_quantile):.0f}% of a gauge's own stage distribution is a documented
   "action stage" proxy when official thresholds are unavailable.
2. Station-specific thresholds respect per-station hydraulics (an arbitrary
   global threshold is explicitly forbidden by the project rules).
3. θ fitted on training data only → no label leakage into validation/test.
4. {cfg.horizon_hours} h horizon on exact-hourly telemetry = real early-warning lead time.

## Class distribution (actual)

| Split | Events (1) | Non-events (0) | Rows | Base rate |
| --- | --- | --- | --- | --- |
| train | {total_events['train']:,} | {len(train) - total_events['train']:,} | {len(train):,} | {total_events['train'] / max(len(train), 1):.2%} |
| validation | {total_events['validation']:,} | {len(val) - total_events['validation']:,} | {len(val):,} | {total_events['validation'] / max(len(val), 1):.2%} |
| test | {total_events['test']:,} | {len(test) - total_events['test']:,} | {len(test):,} | {total_events['test'] / max(len(test), 1):.2%} |

Imbalance handling: class weights / scale-pos-weights inside every model
(no resampling of time-series rows — SMOTE-style methods risk temporal
leakage and are deliberately not used).

## Excluded stations

{chr(10).join('- ' + str(r['station']) + ': ' + str(r['reason']) for _, r in excluded_stations.iterrows())}
"""
    (reports / "labeling_strategy.md").write_text(labeling, encoding="utf-8")

    comp_rows = []
    for name in sorted(val_results, key=lambda n: -val_results[n]["pr_auc"]):
        v = val_results[name]
        comp_rows.append(
            f"| {name}{' (tuned)' if v.get('tuned') else ''} | {v['accuracy']:.3f} | {v['precision']:.3f} | "
            f"{v['recall']:.3f} | {v['f1']:.3f} | {v['roc_auc']:.3f} | {v['pr_auc']:.3f} | "
            f"{v['fn']} | {v['train_seconds']:.1f} |"
        )
    before = load_previous_metrics()
    before_section = ""
    if before:
        before_section = (
            "\n## Before vs after (v1 feature set → v2 feature set + tuning)\n\n"
            "| Metric | v1 (before) | v2 (after) |\n| --- | --- | --- |\n"
            + "\n".join(
                f"| {k} | {before.get(k, '—')} | {after} |"
                for k, after in [
                    ("model", best_name),
                    ("val PR-AUC", f"{val_results[best_name]['pr_auc']:.3f}"),
                    ("val recall", f"{val_results[best_name]['recall']:.3f}"),
                    ("val precision", f"{val_results[best_name]['precision']:.3f}"),
                    ("val F1", f"{val_results[best_name]['f1']:.3f}"),
                    ("feature count (post-preprocess)", f"{len(pre.kept_names)}"),
                ]
            )
            + "\n"
        )

    comp_md = "\n".join(
        [
            "# Model Comparison (validation period, v2 pipeline)",
            "",
            f"_Generated {datetime.now(timezone.utc):%Y-%m-%d %H:%M UTC}. Threshold = F2 optimum on "
            "validation. Test year untouched._",
            "",
            "| Model | Accuracy | Precision | Recall | F1 | ROC-AUC | PR-AUC | FN | Train time (s) |",
            "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
            *comp_rows,
            "",
            f"**Selected: `{best_name}` @ threshold {best_thr:.3f}** — highest validation PR-AUC.",
            "",
            "## Threshold scan (validation, selected model)",
            "",
            pd.DataFrame(scan).to_markdown(index=False),
            "",
            f"Feature importances: {imp_note}. "
            "Figure: reports/figures/feature_importance_" + best_name + ".png",
            before_section,
        ]
    )
    (reports / "model_comparison.md").write_text(comp_md, encoding="utf-8")

    log_entry = {
        "timestamp": started.isoformat(),
        "pipeline_version": "v2",
        "basin_file": cfg.basin_file.name,
        "horizon_hours": cfg.horizon_hours,
        "stage_quantile": cfg.stage_quantile,
        "feature_set": names,
        "seed": cfg.seed,
        "splits": split_meta,
        "rain_match": {
            "by_name": fusion.matched_by_name,
            "by_distance": fusion.matched_by_distance,
            "unmatched": fusion.unmatched,
        },
        "models": {k: {kk: vv for kk, vv in v.items()} for k, v in val_results.items()},
        "selected_model": best_name,
        "selected_threshold": best_thr,
    }
    with open(reports / "experiment_log.jsonl", "a", encoding="utf-8") as fh:
        fh.write(json.dumps(log_entry) + "\n")

    print(f"[train] done in {(datetime.now(timezone.utc) - started).total_seconds():.0f}s")
    return 0


def make_raw(df: pd.DataFrame, names: list[str]) -> tuple[np.ndarray, np.ndarray]:
    X = df[names].to_numpy(dtype=np.float64)
    y = df["label"].to_numpy(dtype=np.int64)
    return X, y


def selected_metrics(val_results: dict, best_name: str, best_m) -> dict:
    out = dict(val_results[best_name])
    out.update(best_m.as_dict())
    return out


def load_previous_metrics() -> dict | None:
    """Read the v1 (before) experiment entry, if present."""
    log = reports_dir() / "experiment_log.jsonl"
    if not log.exists():
        return None
    last_v1 = None
    for line in log.read_text(encoding="utf-8").splitlines():
        try:
            entry = json.loads(line)
        except json.JSONDecodeError:
            continue
        if entry.get("pipeline_version") != "v2":
            last_v1 = entry
    if not last_v1:
        return None
    models = last_v1.get("models", [])
    best = max(models, key=lambda m: m["pr_auc"]) if models else None
    if not best:
        return None
    return {
        "model": best["model"],
        "val PR-AUC": f"{best['pr_auc']:.3f}",
        "val recall": f"{best['recall']:.3f}",
        "val precision": f"{best['precision']:.3f}",
        "val F1": f"{best['f1']:.3f}",
    }


if __name__ == "__main__":
    raise SystemExit(main())
