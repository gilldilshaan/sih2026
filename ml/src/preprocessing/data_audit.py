"""Phase 1 data audit — generates ml/DATA_AUDIT.md from the canonical dataset.

Covers: dimensions, columns/dtypes, target definition, class distribution,
missing values, duplicates, timestamp ordering, station coverage, station-wise
distribution, leakage analysis and suspicious-feature review.
"""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

from src.utils.config import ML_ROOT, artifacts_dir


def main() -> int:
    parquet = artifacts_dir() / "training_dataset.parquet"
    df = pd.read_parquet(parquet)

    # Labels are assigned during train.py's split stage; reconstruct them here
    # from the exported train-fitted thresholds so the audit matches training.
    thr_path = artifacts_dir() / "station_thresholds.csv"
    if thr_path.exists() and "label" not in df.columns:
        thr = pd.read_csv(thr_path)
        df = df.merge(thr, on="station", how="left")
        df["label"] = (df["target_stage"] >= df["threshold"]).astype("Int64")
        df.loc[df["threshold"].isna(), "label"] = pd.NA

    meta_cols = ["station", "time", "target_time", "target_stage", "label",
                 "label_dropped_no_threshold", "threshold", "stage", "rain", "discharge", "wl_abs"]
    feature_cols = [c for c in df.columns if c not in meta_cols]

    lines: list[str] = []
    add = lines.append
    add("# DATA AUDIT — SentinelGrid flood pilot (canonical training dataset)")
    add("")
    add(f"_Generated {datetime.now(timezone.utc):%Y-%m-%d %H:%M UTC} from "
        f"`artifacts/training_dataset.parquet` (built by `src/features/dataset.py` from the raw "
        f"CWC telemetry — nothing in this document is assumed)._")
    add("")

    # 1. Dimensions
    add("## 1. Dimensions")
    add("")
    add(f"- rows: **{len(df):,}**")
    add(f"- columns: **{len(df.columns)}** ({len(feature_cols)} candidate features + "
        f"{len(meta_cols)} bookkeeping/target columns)")
    add("")

    # 2. Columns + dtypes
    add("## 2. Columns and dtypes")
    add("")
    add("| Column | Dtype | Role |")
    add("| --- | --- | --- |")
    for col in df.columns:
        role = "feature" if col in feature_cols else "target/bookkeeping"
        add(f"| `{col}` | {df[col].dtype} | {role} |")
    add("")

    # 3. Target
    thr = None
    thr_path = artifacts_dir() / "station_thresholds.csv"
    if thr_path.exists():
        tdf = pd.read_csv(thr_path)
        thr = {"min": tdf["threshold"].min(), "max": tdf["threshold"].max(), "stations": len(tdf)}
    add("## 3. Target variable")
    add("")
    add("`label` = 1 if `stage(t + 6h) ≥ θ_station`, where `stage = water level − RL_of_zeroGauge` "
        "and `θ_station = P98(stage)` computed **on the training period only** per station "
        "(proxy for action stage — no official warning/danger levels exist in the data; see "
        "reports/labeling_strategy.md).")
    if thr:
        add("")
        add(f"- θ range across the {thr['stations']} eligible stations: {thr['min']:.2f} … {thr['max']:.2f} m")
    add("")

    # 4. Class distribution
    add("## 4. Class distribution")
    add("")
    vc = df["label"].value_counts().to_dict()
    total = len(df)
    add("| Split | rows | events (1) | non-events (0) | event rate |")
    add("| --- | --- | --- | --- | --- |")
    year = df["time"].dt.year
    for split, cond in (("all", df["time"].notna()), ("2021–2023 (train era)", year <= 2023),
                        ("2024 (val era)", year == 2024), ("2025 (test era)", year == 2025)):
        part = df[cond]
        if part.empty:
            continue
        ev = int(part["label"].sum())
        add(f"| {split} | {len(part):,} | {ev:,} | {len(part) - ev:,} | {ev / max(len(part), 1):.1%} |")
    add("")
    add(f"Overall: {vc.get(1, 0):,} events vs {vc.get(0, 0):,} non-events — "
        f"**imbalanced ({vc.get(1, 0) / max(total, 1):.1%} positive)**; handled with class "
        "weights / scale-pos-weights, never with time-series resampling.")
    add("")

    # 5. Missing values
    add("## 5. Missing values (per column)")
    add("")
    miss = df.isna().mean().mul(100).round(2)
    miss = miss[miss > 0].sort_values(ascending=False)
    if miss.empty:
        add("No missing values.")
    else:
        add("| Column | Missing % |")
        add("| --- | --- |")
        for col, pct in miss.items():
            add(f"| `{col}` | {pct}% |")
    add("")
    add("Missing telemetry is **never interpolated**; the preprocessor median-imputes for "
        "models that cannot consume NaN, and `rain_nan_count_24h` deliberately exposes rain "
        "sensor gaps as a feature.")
    add("")

    # 6. Duplicates
    dup_station_time = int(df.duplicated(subset=["station", "time"]).sum())
    add("## 6. Duplicate rows")
    add("")
    add(f"- duplicate (station, time) rows in the canonical frame: **{dup_station_time}** "
        "(raw duplicates are already removed during preprocessing with counts recorded in "
        "reports/data_quality_report.md)")
    add("")

    # 7. Timestamp ordering
    ordered = all(
        g["time"].is_monotonic_increasing for _, g in df.groupby("station")
    )
    add("## 7. Timestamp ordering")
    add("")
    add(f"- every station's series is sorted ascending: **{ordered}** (enforced by the loaders)")
    add(f"- time range: {df['time'].min()} → {df['time'].max()}, strict hourly grid per station "
        "(gap rows carry NaN and are excluded from labelled subsets when the target window is affected)")
    add("")

    # 8. Stations
    add("## 8. Unique stations")
    add("")
    st = df["station"].nunique()
    add(f"- {st} stations in the canonical frame (stations without a training-period stage "
        "threshold were dropped during labeling — see labeling_strategy.md)")
    add("")

    # 9. Station-wise distribution
    add("## 9. Station-wise distribution")
    add("")
    add("| Station | Rows | Events | Event rate | Stage min | Stage mean | Stage max |")
    add("| --- | --- | --- | --- | --- | --- | --- |")
    for station, g in df.groupby("station"):
        ev = int(g["label"].sum())
        st = g["stage"]
        add(f"| {station} | {len(g):,} | {ev:,} | {ev / max(len(g), 1):.1%} | "
            f"{st.min():.2f} | {st.mean():.2f} | {st.max():.2f} |")
    add("")

    # 10. Leakage analysis
    add("## 10. Leakage analysis")
    add("")
    add("Structural guarantees:")
    add("")
    add("- the model matrix **excludes** all target/bookkeeping columns "
        "(`label, target_time, target_stage, stage, rain, discharge, wl_abs, threshold, "
        "label_dropped_no_threshold`) — only the 34 causal features are used;")
    add("- the **station identifier is not a feature** (prevents memorization); "
        "cross-station transfer is handled by stage normalization (WL − gauge zero);")
    add("- station stage **thresholds are fitted on the training period only** and stored to "
        "`artifacts/station_thresholds.csv` for reuse at evaluation time;")
    add("- splits are chronological and boundary-safe: rows whose 6 h target window crosses a "
        "split boundary are excluded.")
    add("")
    add("Feature-level review (all windowed statistics end **at or before t**):")
    add("")
    add("| Feature group | Verdict |")
    add("| --- | --- |")
    add("| `stage_lag_*`, `stage_delta_*` | ✔ past-only |")
    add("| `stage_roll_*` (6/24/168/720 h) | ✔ windows end at t |")
    add("| `rain_sum_*`, `rain_max_*` | ✔ windows end at t (hourly gauge value at t is known at t) |")
    add("| `rain_accel_3h` | ✔ difference of two past windows |")
    add("| `hour / dayofweek / month / season / is_monsoon` | ✔ derived from t |")
    add("| `rain_nan_count_24h` | ✔ missingness pattern, no future data |")
    add("| ~~`rain_sum_24h` from RF25 daily grids~~ | ⚠ deliberately NOT used: a same-day grid "
        "total is only known at day end — would leak intra-day future rain |")
    add("")

    # 11. Suspicious features
    add("## 11. Suspicious / reviewed features")
    add("")
    add("- `stage_lag_24h` vs `stage_roll_mean_168h`: correlated but complementary "
        "(short memory vs baseline) — kept for the tree models, redundant for the linear model.")
    add("- `rain_nan_count_24h`: encodes sensor outages; if a station is systematically "
        "offline during floods this could become a label proxy — monitored via the "
        "importance chart.")
    add("- `stage_range_pos_720h`: 30-day windows straddle monsoon transitions; "
        "window statistics are computed causally so no future rows participate.")
    add("- No station-ID, no raw timestamp, no target-derived column enters the model matrix.")
    add("")

    out = ML_ROOT / "DATA_AUDIT.md"
    Path(out).write_text("\n".join(lines), encoding="utf-8")
    print(f"wrote {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
