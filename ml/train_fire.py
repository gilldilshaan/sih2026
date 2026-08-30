"""Fire-occurrence (susceptibility) model — training + honest evaluation.

Problem: binary classification per (0.1° cell, day) over the Jharkhand pilot
bbox — P(>=1 VIIRS vegetation-fire detection in the cell today).

  train   2021-01-08 .. 2023-12-31
  val     2024-01-01 .. 2024-12-31   (threshold selection)
  test    2025-01-01 .. 2025-12-31   (single final evaluation)

No future information: rain features are causal sums up to the previous day
within the same date row; seasonality/geography are static. Temporal split,
no shuffling.

Artifacts:
  artifacts/fire_model.joblib            HistGB model + feature list + meta
  artifacts/fire_zone_susceptibility.json per-zone day-of-year susceptibility
                                         curve (climatological rainfall)
  artifacts/fire_metrics.json            test metrics + confusion matrix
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
    average_precision_score, confusion_matrix, f1_score,
    precision_score, recall_score, roc_auc_score,
)

from src.fire.dataset import FEATURES, build_fire_dataset
from src.utils.config import artifacts_dir

RAW_DIR = Path(__file__).resolve().parent / "data" / "raw"

# Pilot zones / districts whose centroid gets a susceptibility curve.
ZONES = {
    "Dalma Hills (East Singhbhum)": (22.87, 86.103),
    "Subarnarekha Basin (Jamshedpur)": (22.8156, 86.2161),
    "Jamshedpur Industrial Belt": (22.7907, 86.1736),
    "Ranchi": (23.3441, 85.3096),
    "Dhanbad": (23.7957, 86.4304),
    "Bokaro": (23.6693, 86.1511),
    "Saraikela-Kharsawan": (22.6967, 85.7333),
    "Ghatsila (East Singhbhum)": (22.5859, 86.4779),
}


def main() -> int:
    t0 = time.perf_counter()
    print("[fire] building dataset from FIRMS archives + CWC gauge rainfall ...")
    ds = build_fire_dataset(RAW_DIR)
    df = ds.df
    print(f"[fire] rows={ds.meta['rows']:,} cells={ds.meta['cells']:,} "
          f"positives={ds.meta['positives']:,} "
          f"({ds.meta['positives']/ds.meta['rows']*100:.2f}%)")

    df["date"] = pd.to_datetime(df["date"])
    df["year"] = df["date"].dt.year
    tr = df[df.year <= 2023]
    va = df[df.year == 2024]
    te = df[df.year == 2025]
    print(f"[fire] split rows: train={len(tr):,} val={len(va):,} test={len(te):,} "
          f"| train pos={tr.label.sum():,} val pos={va.label.sum():,} test pos={te.label.sum():,}")

    X_tr, y_tr = tr[FEATURES], tr["label"]
    X_va, y_va = va[FEATURES], va["label"]
    X_te, y_te = te[FEATURES], te["label"]

    model = HistGradientBoostingClassifier(
        max_iter=300, learning_rate=0.08, max_depth=None,
        max_leaf_nodes=31, min_samples_leaf=40,
        l2_regularization=1.0, random_state=42,
    )
    model.fit(X_tr, y_tr)

    p_va = model.predict_proba(X_va)[:, 1]
    ap_va = average_precision_score(y_va, p_va)
    # operating threshold: recall-weighted sweep on validation
    best_t, best_f = 0.5, -1.0
    for t in np.linspace(0.05, 0.95, 181):
        f1 = f1_score(y_va, (p_va >= t).astype(int))
        if f1 > best_f:
            best_f, best_t = f1, float(t)
    print(f"[fire] val PR-AUC={ap_va:.3f} | operating threshold={best_t:.2f} (val F1={best_f:.3f})")

    p_te = model.predict_proba(X_te)[:, 1]
    pred = (p_te >= best_t).astype(int)
    cm = confusion_matrix(y_te, pred)
    metrics = {
        "model": "HistGradientBoostingClassifier",
        "features": FEATURES,
        "operating_threshold": best_t,
        "test": {
            "rows": int(len(te)),
            "positives": int(y_te.sum()),
            "prevalence_pct": round(100 * float(y_te.mean()), 2),
            "pr_auc": round(float(average_precision_score(y_te, p_te)), 4),
            "roc_auc": round(float(roc_auc_score(y_te, p_te)), 4),
            "precision": round(float(precision_score(y_te, pred)), 4),
            "recall": round(float(recall_score(y_te, pred)), 4),
            "f1": round(float(f1_score(y_te, pred)), 4),
            "confusion_matrix": {
                "tn": int(cm[0, 0]), "fp": int(cm[0, 1]),
                "fn": int(cm[1, 0]), "tp": int(cm[1, 1]),
            },
            "recall_at_top_5pct": round(float(
                y_te.iloc[np.argsort(-p_te)[: max(1, len(y_te) // 20)]].mean()), 4),
        },
        "validation_pr_auc": round(float(ap_va), 4),
        "trained_at": pd.Timestamp.utcnow().isoformat(),
    }

    # --- baselines (honest comparison, evaluated on the SAME test window) ---
    month_peak = te["date"].dt.month.isin([2, 3, 4, 5]).astype(int)  # seasonal rule
    metrics["baselines"] = {
        "seasonal_rule_feb_may": {
            "precision": round(float(precision_score(y_te, month_peak, zero_division=0)), 4),
            "recall": round(float(recall_score(y_te, month_peak)), 4),
            "f1": round(float(f1_score(y_te, month_peak)), 4),
        },
    }
    # month-climatology baseline: month-only rate learned on train
    rate = tr.assign(m=tr.date.dt.month).groupby("m")["label"].mean()
    p_clim = te["date"].dt.month.map(rate).to_numpy()
    metrics["baselines"]["month_climatology"] = {
        "pr_auc": round(float(average_precision_score(y_te, p_clim)), 4),
        "roc_auc": round(float(roc_auc_score(y_te, p_clim)), 4),
    }

    print(json.dumps(metrics["test"], indent=1))
    print("baselines:", json.dumps(metrics["baselines"]))

    # --- artifacts ---
    art = artifacts_dir()
    joblib.dump({"model": model, "features": FEATURES,
                 "operating_threshold": best_t,
                 "meta": {"version": "fire-susceptibility-v1.0",
                          "trained_at": metrics["trained_at"],
                          "test_metrics": metrics["test"]}},
                art / "fire_model.joblib")

    # per-zone day-of-year susceptibility with CLIMATOLOGICAL rain inputs
    # (rain_7d/30d + dry_spell averaged per mm-dd over TRAIN years at the
    #  zone's nearest gauge — no real-time weather claimed)
    clim = (tr.assign(mmdd=tr.date.dt.strftime("%m-%d"))
              .groupby("mmdd")[["rain_7d", "rain_30d", "dry_spell"]].mean())
    doy_idx = pd.date_range("2001-01-01", "2001-12-31", freq="D")
    curves = {}
    for zone, (lat, lon) in ZONES.items():
        la = int((lat - ds.meta["bbox"][0]) / ds.meta["cell_deg"])
        lo = int((lon - ds.meta["bbox"][2]) / ds.meta["cell_deg"])
        cell_rows = tr[(tr.lat_cell == la) & (tr.lon_cell == lo)]
        climz = (cell_rows.assign(mmdd=cell_rows.date.dt.strftime("%m-%d"))
                          .groupby("mmdd")[["rain_7d", "rain_30d", "dry_spell"]].mean())
        rows = []
        for d in doy_idx:
            k = d.strftime("%m-%d")
            c = climz.loc[k] if k in climz.index else clim.mean()
            x = pd.DataFrame([{
                "month_sin": np.sin(2 * np.pi * d.month / 12),
                "month_cos": np.cos(2 * np.pi * d.month / 12),
                "doy_sin": np.sin(2 * np.pi * d.dayofyear / 365.25),
                "doy_cos": np.cos(2 * np.pi * d.dayofyear / 365.25),
                "lat": lat, "lon": lon,
                "rain_7d": c["rain_7d"], "rain_30d": c["rain_30d"],
                "dry_spell": c["dry_spell"],
            }])[FEATURES]
            rows.append(round(float(model.predict_proba(x)[0, 1]), 4))
        curves[zone] = {"lat": lat, "lon": lon,
                        "curve": dict(zip([d.strftime("%m-%d") for d in doy_idx], rows))}

    (art / "fire_zone_susceptibility.json").write_text(json.dumps({
        "version": "fire-susceptibility-v1.0",
        "note": ("Daily fire-occurrence susceptibility per zone from the trained "
                 "model with CLIMATOLOGICAL rainfall — seasonal intelligence, not "
                 "real-time fire detection. Real-time: satellite (FIRMS) + node "
                 "rule engine."),
        "zones": curves,
    }, indent=1), encoding="utf-8")
    (art / "fire_metrics.json").write_text(json.dumps(metrics, indent=1), encoding="utf-8")

    print(f"[fire] done in {time.perf_counter()-t0:.0f}s — artifacts in {art}")
    print("FIRE TRAINING COMPLETE")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
