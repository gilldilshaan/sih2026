"""Enhanced flood model (v3) — additional causal features, identical framework.

BASELINE  : production model.joblib (v2, 34 features, GB lr0.08/d3/150, τ=0.047)
ENHANCED  : same canonical dataset + same labels + same chronological split +
            same model family/hyperparameters + v3 features (all strictly
            causal), written to artifacts/flood_enhanced/ — production
            artifacts are NOT modified.

v3 additions (provenance + causal semantics in CONTRACTS.md / FEATURE_REGISTRY):
  stage_lag_12h, stage_delta_12h, stage_delta_24h       CWC WL, causal lags
  rain_sum_72h, rain_sum_168h                           CWC gauge rain, causal sums
  stage_roll_mean_12h                                   CWC WL, trailing window
  stage_slope_3h = delta_3h(t) − delta_3h(t−3h)         trend-acceleration proxy
  gwetroot_lag1, gwetroot_7d                            NASA POWER root-zone wetness
                                                        (nearest grid point, lag-1 d)
  elevation_mean_m, slope_deg                           AWS Terrain Tiles (static)
  upstream_stage_lag{3,6,12}h                           documented pairs only:
                                                        Jamshedpur ← Adityapur/Chandil Dam
                                                        Ghatsila ← Jamshedpur
"""

from __future__ import annotations

import json
import time
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.inspection import permutation_importance

from src.evaluation.metrics import evaluate, select_threshold_recall_weighted
from src.features.dataset import build_canonical_dataset
from src.models.preprocess import FeaturePreprocessor
from src.utils.config import artifacts_dir, load_config

ART = artifacts_dir() / "flood_enhanced"

UPSTREAM = {
    "Jamshedpur": [("Adityapur", 3), ("Adityapur", 6), ("Chandil Dam", 3), ("Chandil Dam", 6)],
    "Ghatsila": [("Jamshedpur", 6), ("Jamshedpur", 12)],
}

V3_FEATURES = [
    "stage_lag_12h", "stage_delta_12h", "stage_delta_24h",
    "rain_sum_72h", "rain_sum_168h",
    "stage_roll_mean_12h", "stage_slope_3h",
    "gwetroot_lag1", "gwetroot_7d",
    "elevation_mean_m", "slope_deg",
    "upstream_stage_lag_3h", "upstream_stage_lag_6h", "upstream_stage_lag_12h",
]

BASE_FEATS = [
    "stage_lag_1h", "stage_lag_3h", "stage_lag_6h", "stage_lag_24h",
    "stage_delta_1h", "stage_delta_3h", "stage_delta_6h",
    "stage_roll_mean_6h", "stage_roll_std_6h", "stage_roll_max_6h",
    "stage_roll_mean_24h", "stage_roll_std_24h", "stage_roll_max_24h",
    "stage_roll_min_6h", "stage_roll_min_24h", "stage_roll_mean_168h",
    "stage_baseline_dev_168h", "stage_range_pos_720h",
    "rain_sum_1h", "rain_sum_3h", "rain_sum_6h", "rain_sum_12h",
    "rain_sum_24h", "rain_sum_48h", "rain_nan_count_24h",
    "rain_max_6h", "rain_max_3h", "rain_mean_intensity_3h", "rain_accel_3h",
    "hour", "dayofweek", "month", "season", "is_monsoon",
]


def add_v3_features(df: pd.DataFrame, power: pd.DataFrame, terrain_st: pd.DataFrame) -> pd.DataFrame:
    df = df.sort_values(["station", "time"]).reset_index(drop=True)
    g = df.groupby("station", sort=False)

    df["stage_lag_12h"] = g["stage"].shift(12)
    df["stage_delta_12h"] = df["stage"] - df["stage_lag_12h"]
    df["stage_delta_24h"] = df["stage"] - df["stage_lag_24h"]
    df["stage_roll_mean_12h"] = g["stage"].transform(lambda s: s.rolling(12, min_periods=6).mean())
    df["rain_sum_72h"] = g["rain"].transform(lambda s: s.rolling(72, min_periods=6).sum())
    df["rain_sum_168h"] = g["rain"].transform(lambda s: s.rolling(168, min_periods=12).sum())

    d3 = df["stage"] - g["stage"].shift(3)
    df["stage_slope_3h"] = d3 - (df["stage"].shift(3) - df["stage"].shift(6))

    pts = power[["lat", "lon"]].drop_duplicates().reset_index(drop=True)
    df["date_d"] = df["time"].dt.normalize()

    # station coordinates from the CWC station registry (canonical frame has none)
    reg = json.loads((Path(__file__).resolve().parent.parent / "backend" / "app" /
                      "station_registry.json").read_text(encoding="utf-8"))
    scoords = pd.DataFrame([{"station": s["station_id"],
                             "lat": s.get("latitude"), "lon": s.get("longitude")}
                            for s in reg["stations"]]).dropna()

    def nearest(lat: float, lon: float):
        d2 = (pts.lat - lat) ** 2 + (pts.lon - lon) ** 2
        return pts.loc[d2.idxmin()]

    power_lag = power.copy()
    power_lag["date_d"] = power_lag["date"] - pd.Timedelta(days=1)  # causal: D-1 value
    gw = power_lag.set_index(["date_d", "lat", "lon"])["GWETROOT"]
    gw7_df = pd.DataFrame({
        "date_d": power_lag["date_d"].values,
        "lat": power_lag["lat"].values,
        "lon": power_lag["lon"].values,
        "gw7": power_lag.set_index(["date_d", "lat", "lon"])
              .groupby(["lat", "lon"])["GWETROOT"]
              .transform(lambda s: s.rolling(7, min_periods=4).mean()).values,
    }).set_index(["date_d", "lat", "lon"])["gw7"]

    coords = scoords.set_index("station")
    gw1_col = np.full(len(df), np.nan)
    gw7_col = np.full(len(df), np.nan)
    for st, row in coords.iterrows():
        near = nearest(float(row.lat), float(row.lon))
        plat, plon = float(near.lat), float(near.lon)
        idx = df.index[df.station == st]
        dates = pd.DatetimeIndex(df.loc[idx, "date_d"])
        mi = pd.MultiIndex.from_arrays([dates, np.full(len(idx), plat), np.full(len(idx), plon)])
        gw1_col[idx] = gw.reindex(mi).to_numpy()
        gw7_col[idx] = gw7_df.reindex(mi).to_numpy()
    df["gwetroot_lag1"] = gw1_col
    df["gwetroot_7d"] = gw7_col

    df = df.merge(terrain_st[["station", "elevation_mean_m", "slope_deg"]], on="station", how="left")

    up_series = {st: sub.set_index("time")["stage"]
                 for st, sub in df.groupby("station", sort=False)}
    for target, pairs in UPSTREAM.items():
        tmask = df["station"] == target
        tidx = df.index[tmask]
        ttimes = pd.DatetimeIndex(df.loc[tidx, "time"])
        for up, lag in pairs:
            s_lag = up_series[up].copy()
            s_lag.index = s_lag.index + pd.Timedelta(hours=lag)
            df.loc[tidx, f"upstream_stage_lag_{lag}h"] = s_lag.reindex(ttimes).to_numpy()

    return df.drop(columns=["date_d"])


def main() -> int:
    t0 = time.perf_counter()
    env = Path(__file__).resolve().parent / "data" / "environment"
    power = pd.read_parquet(env / "power_jharkhand_daily_2021_2025.parquet")
    terrain_st = pd.read_parquet(env / "terrain_stations.parquet")

    cfg = load_config()
    df, _, _ = build_canonical_dataset(cfg)
    print(f"[flood-v3] canonical rows: {len(df):,}", flush=True)

    df = add_v3_features(df, power, terrain_st)

    thr = pd.read_csv(artifacts_dir() / "station_thresholds.csv")
    df = df.merge(thr, on="station", how="inner")
    df["label"] = (df["target_stage"] >= df["threshold"]).astype("int8")
    df = df.dropna(subset=["target_stage"]).reset_index(drop=True)
    print(f"[flood-v3] labeled rows (production parity): {len(df):,} | pos={int(df.label.sum()):,}", flush=True)

    feats = BASE_FEATS + V3_FEATURES
    df["year"] = df["time"].dt.year
    tr, va, te = df[df.year <= 2023], df[df.year == 2024], df[df.year == 2025]
    print(f"[flood-v3] split: train={len(tr):,} val={len(va):,} test={len(te):,} "
          f"(pos {int(tr.label.sum()):,}/{int(va.label.sum()):,}/{int(te.label.sum()):,})", flush=True)

    pre = FeaturePreprocessor()
    X_tr_raw, y_tr = tr[feats].to_numpy(dtype=np.float64), tr["label"].to_numpy()
    X_va_raw, y_va = va[feats].to_numpy(dtype=np.float64), va["label"].to_numpy()
    X_te_raw, y_te = te[feats].to_numpy(dtype=np.float64), te["label"].to_numpy()
    pre.feature_names = list(feats)
    pre.fit(X_tr_raw, feats)
    X_tr = pre.transform(X_tr_raw)
    X_va = pre.transform(X_va_raw)
    X_te = pre.transform(X_te_raw)

    model = GradientBoostingClassifier(n_estimators=150, learning_rate=0.08,
                                       max_depth=3, random_state=42)
    n = len(y_tr)
    counts = np.bincount(y_tr.astype(int), minlength=2)
    w = np.where(y_tr == 1, n / (2 * max(counts[1], 1)), n / (2 * max(counts[0], 1)))
    t1 = time.perf_counter()
    model.fit(X_tr, y_tr, sample_weight=w)
    print(f"[flood-v3] fit {time.perf_counter()-t1:.0f}s", flush=True)

    p_va = model.predict_proba(X_va)[:, 1]
    thr_v, _ = select_threshold_recall_weighted(y_va, p_va, beta=2.0)
    m_test = evaluate(y_te, model.predict_proba(X_te)[:, 1], thr_v)
    print("[flood-v3] TEST:", json.dumps({
        "threshold": m_test.threshold, "precision": round(m_test.precision, 4),
        "recall": round(m_test.recall, 4), "f1": round(m_test.f1, 4),
        "roc_auc": round(m_test.roc_auc, 4), "pr_auc": round(m_test.pr_auc, 4),
        "tp": m_test.tp, "fp": m_test.fp, "fn": m_test.fn, "tn": m_test.tn}), flush=True)

    rng = np.random.default_rng(42)
    sample = rng.choice(len(X_te), size=min(20000, len(X_te)), replace=False)
    t2 = time.perf_counter()
    pi = permutation_importance(model, X_te[sample], y_te[sample],
                                scoring="average_precision", n_repeats=3, random_state=42)
    imp = sorted(zip(feats, pi.importances_mean), key=lambda x: -x[1])[:15]
    print(f"[flood-v3] permutation importance ({time.perf_counter()-t2:.0f}s):")
    for name, val in imp:
        print(f"    {name:>28} {val:+.4f}")

    out = ART
    out.mkdir(parents=True, exist_ok=True)
    joblib.dump({
        "pipeline": model,
        "preprocessor_state": {
            "feature_names": pre.feature_names, "kept_names": list(pre.kept_names),
            "dropped_names": list(pre.dropped_names), "medians": pre.medians.tolist(),
        },
        "features_v3": V3_FEATURES,
        "threshold": float(thr_v),
        "model_version": "flood-stage-exceedance-v3.0-enhanced",
        "upstream_pairs": UPSTREAM,
        "metrics_test": {
            "precision": round(m_test.precision, 4), "recall": round(m_test.recall, 4),
            "f1": round(m_test.f1, 4), "roc_auc": round(m_test.roc_auc, 4),
            "pr_auc": round(m_test.pr_auc, 4),
            "tp": m_test.tp, "fp": m_test.fp, "fn": m_test.fn, "tn": m_test.tn,
        },
        "trained_at": pd.Timestamp.now("UTC").isoformat(),
    }, out / "model.joblib")
    (out / "metrics.json").write_text(json.dumps({
        "baseline_production_v2": {
            "precision": 0.4963, "recall": 0.9251, "f1": 0.6460,
            "roc_auc": 0.8011, "pr_auc": 0.6288,
            "tp": 6296, "fp": 6390, "fn": 510, "tn": 4114,
        },
        "enhanced_v3": {
            "threshold": round(float(thr_v), 4),
            "precision": round(m_test.precision, 4), "recall": round(m_test.recall, 4),
            "f1": round(m_test.f1, 4), "roc_auc": round(m_test.roc_auc, 4),
            "pr_auc": round(m_test.pr_auc, 4),
            "tp": m_test.tp, "fp": m_test.fp, "fn": m_test.fn, "tn": m_test.tn,
        },
        "permutation_importance_top": [[nm, round(float(v), 5)] for nm, v in imp],
        "features_v3": V3_FEATURES,
        "provenance": {
            "power": "NASA POWER daily regional (AG), bbox 21.0-25.4 N / 83.3-88.0 E, 2021-2025, lag-1 day",
            "terrain": "AWS Terrain Tiles terrarium z9 (static elevation/slope)",
            "upstream": "documented Kharkai/Subarnarekha station pairs only",
        },
    }, indent=1), encoding="utf-8")
    print(f"[flood-v3] done in {time.perf_counter()-t0:.0f}s -> {out}")
    print("FLOOD ENHANCED TRAINING COMPLETE")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
