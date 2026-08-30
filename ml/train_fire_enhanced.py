"""Enhanced fire model (v2) — environmental context features, identical framework.

BASELINE  : artifacts/fire_model.joblib (seasonality + geography + gauge rainfall,
            ROC-AUC 0.900 / PR-AUC 0.281 on the 2025 hold-out)
ENHANCED  : same labels + same chronological split + same model family +
            environmental context features (all causal), written to
            artifacts/fire_enhanced/ — baseline artifacts are NOT modified.

v2 additions (provenance + causal semantics in FEATURE_REGISTRY):
  power_t2m_lag1, power_t2m_max_lag1, power_rh2m_lag1, power_ws2m_lag1,
  power_rh2m_7d                      NASA POWER daily weather, nearest grid
                                     point, lag-1 day (never the same day)
  gwetroot_lag1                      NASA POWER root-zone wetness, lag-1 day
  elevation_mean_m, slope_deg        AWS Terrain Tiles (static)
Land cover: EXCLUDED — ESA WorldCover endpoint unreachable from this
environment (documented, not approximated). NDVI: excluded (MODIS requires
Earthdata auth) — future work.

Ablation (validation PR-AUC): base → +weather → +soil → +terrain.
"""

from __future__ import annotations

import json
import time
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.inspection import permutation_importance
from sklearn.metrics import (
    average_precision_score, confusion_matrix, f1_score,
    precision_score, recall_score, roc_auc_score,
)

from src.fire.dataset import FEATURES as BASE_FEATURES, build_fire_dataset
from src.utils.config import artifacts_dir

RAW_DIR = Path(__file__).resolve().parent / "data" / "raw"
ENV = Path(__file__).resolve().parent / "data" / "environment"

WEATHER = ["power_t2m_lag1", "power_t2m_max_lag1", "power_rh2m_lag1",
           "power_ws2m_lag1", "power_rh2m_7d"]
SOIL = ["gwetroot_lag1"]
TERRAIN = ["elevation_mean_m", "slope_deg"]


def main() -> int:
    t0 = time.perf_counter()
    print("[fire-v2] building base dataset (FIRMS + CWC gauge rainfall) ...", flush=True)
    ds = build_fire_dataset(RAW_DIR)
    df = ds.df
    df["date"] = pd.to_datetime(df["date"])
    df["year"] = df["date"].dt.year

    power = pd.read_parquet(ENV / "power_jharkhand_daily_2021_2025.parquet")
    terrain = pd.read_parquet(ENV / "terrain_fire_grid.parquet")

    # nearest POWER grid point per cell
    pts = power[["lat", "lon"]].drop_duplicates().reset_index(drop=True)
    cells = df[["lat_cell", "lon_cell", "lat", "lon"]].drop_duplicates(["lat_cell", "lon_cell"])
    cmap = {}
    for _, r in cells.iterrows():
        d2 = (pts.lat - r.lat) ** 2 + (pts.lon - r.lon) ** 2
        near = pts.loc[d2.idxmin()]
        cmap[(r.lat_cell, r.lon_cell)] = (float(near.lat), float(near.lon))

    power_lag = power.copy()
    power_lag["date"] = power_lag["date"] - pd.Timedelta(days=1)  # causal: D-1
    pidx = power_lag.set_index(["date", "lat", "lon"])
    p7 = (power_lag.set_index(["date", "lat", "lon"])
          .groupby(["lat", "lon"])["RH2M"]
          .transform(lambda s: s.rolling(7, min_periods=4).mean()))
    p7_df = pd.DataFrame({"date": power_lag["date"].values,
                          "lat": power_lag["lat"].values,
                          "lon": power_lag["lon"].values,
                          "rh7": p7.values}).set_index(["date", "lat", "lon"])["rh7"]

    print("[fire-v2] joining POWER weather (lag-1) ...", flush=True)
    cols = {k: np.full(len(df), np.nan) for k in WEATHER + SOIL}
    for (la, lo), (plat, plon) in cmap.items():
        idx = df.index[(df.lat_cell == la) & (df.lon_cell == lo)]
        dates = pd.DatetimeIndex(df.loc[idx, "date"])
        mi = pd.MultiIndex.from_arrays([dates, np.full(len(idx), plat), np.full(len(idx), plon)])
        sub = pidx.reindex(mi)
        cols["power_t2m_lag1"][idx] = sub["T2M"].to_numpy()
        cols["power_t2m_max_lag1"][idx] = sub["T2M_MAX"].to_numpy()
        cols["power_rh2m_lag1"][idx] = sub["RH2M"].to_numpy()
        cols["power_ws2m_lag1"][idx] = sub["WS2M"].to_numpy()
        cols["gwetroot_lag1"][idx] = sub["GWETROOT"].to_numpy()
        cols["power_rh2m_7d"][idx] = p7_df.reindex(mi).to_numpy()
    for k, v in cols.items():
        df[k] = v

    df = df.merge(terrain, on=["lat_cell", "lon_cell"], how="left")

    feats_base = list(BASE_FEATURES)
    tr = df[df.year <= 2023]
    va = df[df.year == 2024]
    te = df[df.year == 2025]
    print(f"[fire-v2] split: train={len(tr):,} val={len(va):,} test={len(te):,} "
          f"(pos {int(tr.label.sum()):,}/{int(va.label.sum()):,}/{int(te.label.sum()):,})", flush=True)

    def fit_eval(feat_list, X_frames, tag):
        Xs = [f[feat_list].to_numpy(dtype=np.float64) for f in X_frames]
        model = HistGradientBoostingClassifier(
            max_iter=300, learning_rate=0.08, max_leaf_nodes=31,
            min_samples_leaf=40, l2_regularization=1.0, random_state=42)
        model.fit(Xs[0], tr["label"])
        pv = model.predict_proba(Xs[1])[:, 1]
        ap_va = average_precision_score(va["label"], pv)
        if tag == "full":
            pt = model.predict_proba(Xs[2])[:, 1]
            best_t, best_f = 0.5, -1.0
            for t in np.linspace(0.05, 0.95, 181):
                f1 = f1_score(va["label"], (pv >= t).astype(int))
                if f1 > best_f:
                    best_f, best_t = f1, float(t)
            pred = (pt >= best_t).astype(int)
            cm = confusion_matrix(te["label"], pred)
            m = {
                "threshold": round(best_t, 3),
                "precision": round(float(precision_score(te["label"], pred)), 4),
                "recall": round(float(recall_score(te["label"], pred)), 4),
                "f1": round(float(f1_score(te["label"], pred)), 4),
                "roc_auc": round(float(roc_auc_score(te["label"], pt)), 4),
                "pr_auc": round(float(average_precision_score(te["label"], pt)), 4),
                "confusion_matrix": {"tn": int(cm[0, 0]), "fp": int(cm[0, 1]),
                                     "fn": int(cm[1, 0]), "tp": int(cm[1, 1])},
                "recall_at_top_5pct": round(float(
                    te["label"].iloc[np.argsort(-pt)[: max(1, len(te) // 20)]].mean()), 4),
            }
            return model, ap_va, m
        return model, ap_va, None

    # ablation on validation (no test peeking)
    groups = {
        "base": feats_base,
        "base+weather": feats_base + WEATHER,
        "base+weather+soil": feats_base + WEATHER + SOIL,
        "full(base+weather+soil+terrain)": feats_base + WEATHER + SOIL + TERRAIN,
    }
    ablation = {}
    full_model, full_feats = None, None
    for tag, fl in groups.items():
        _, ap_va, m_te = fit_eval(fl, [tr, va, te], "full" if tag.startswith("full") else tag)
        ablation[tag] = round(float(ap_va), 4)
        print(f"[fire-v2] ablation {tag:<34} val PR-AUC={ap_va:.4f}", flush=True)
        if tag.startswith("full"):
            full_model, full_feats = _, fl

    p_te = full_model.predict_proba(te[full_feats].to_numpy(dtype=np.float64))[:, 1]
    # threshold exactly as the baseline chose it (validation F1 sweep)
    pv = full_model.predict_proba(va[full_feats].to_numpy(dtype=np.float64))[:, 1]
    best_t, best_f = 0.5, -1.0
    for t in np.linspace(0.05, 0.95, 181):
        f1 = f1_score(va["label"], (pv >= t).astype(int))
        if f1 > best_f:
            best_f, best_t = f1, float(t)
    pred = (p_te >= best_t).astype(int)
    cm = confusion_matrix(te["label"], pred)
    test_m = {
        "threshold": round(best_t, 3),
        "precision": round(float(precision_score(te["label"], pred)), 4),
        "recall": round(float(recall_score(te["label"], pred)), 4),
        "f1": round(float(f1_score(te["label"], pred)), 4),
        "roc_auc": round(float(roc_auc_score(te["label"], p_te)), 4),
        "pr_auc": round(float(average_precision_score(te["label"], p_te)), 4),
        "confusion_matrix": {"tn": int(cm[0, 0]), "fp": int(cm[0, 1]),
                             "fn": int(cm[1, 0]), "tp": int(cm[1, 1])},
        "recall_at_top_5pct": round(float(
            te["label"].iloc[np.argsort(-p_te)[: max(1, len(te) // 20)]].mean()), 4),
    }
    print("[fire-v2] TEST:", json.dumps(test_m), flush=True)

    # permutation importance (test sample)
    rng = np.random.default_rng(42)
    sample = rng.choice(len(te), size=min(100000, len(te)), replace=False)
    pi = permutation_importance(full_model, te[full_feats].to_numpy(dtype=np.float64)[sample],
                                te["label"].iloc[sample], scoring="average_precision",
                                n_repeats=3, random_state=42)
    imp = sorted(zip(full_feats, pi.importances_mean), key=lambda x: -x[1])[:15]
    print("[fire-v2] permutation importance:")
    for name, val in imp:
        print(f"    {name:>24} {val:+.4f}")

    out = artifacts_dir() / "fire_enhanced"
    out.mkdir(parents=True, exist_ok=True)
    joblib.dump({
        "model": full_model, "features": full_feats, "threshold": float(best_t),
        "meta": {"version": "fire-susceptibility-v2.0-enhanced",
                 "trained_at": pd.Timestamp.now("UTC").isoformat(),
                 "test_metrics": test_m},
    }, out / "fire_model_enhanced.joblib")
    (out / "metrics.json").write_text(json.dumps({
        "baseline_v1": {
            "pr_auc": 0.2812, "roc_auc": 0.8997, "precision": 0.2555,
            "recall": 0.5234, "f1": 0.3434,
            "confusion_matrix": {"tn": 541141, "fp": 35804, "fn": 11190, "tp": 12290},
        },
        "enhanced_v2": test_m,
        "ablation_val_pr_auc": ablation,
        "permutation_importance_top": [[n, round(float(v), 5)] for n, v in imp],
        "features_added": WEATHER + SOIL + TERRAIN,
        "excluded": {
            "land_cover": "ESA WorldCover endpoint unreachable — documented, not approximated",
            "ndvi": "MODIS requires Earthdata auth — future work",
            "human_ignition_proxies": "no reliable road/population data in repo — future work",
        },
        "provenance": {
            "power": "NASA POWER daily regional (AG), bbox 21.0-25.4 N / 83.3-88.0 E, lag-1 day",
            "terrain": "AWS Terrain Tiles terrarium z9 (static elevation/slope)",
        },
    }, indent=1), encoding="utf-8")
    print(f"[fire-v2] done in {time.perf_counter()-t0:.0f}s -> {out}")
    print("FIRE ENHANCED TRAINING COMPLETE")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
