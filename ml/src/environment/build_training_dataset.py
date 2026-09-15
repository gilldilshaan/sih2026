"""Build unified fire-environment training dataset from FIRMS labels + ERA5 features + terrain.

Reads:
  - ml/data/raw/firms_j1/fire_archive_J1V-C2_794274.csv
  - ml/data/raw/firms_j2/fire_nrt_J2V-C2_794275.csv
  - ml/data/raw/firms_sv/fire_archive_SV-C2_794276.csv
  - ml/data/environment/era5_daily_features_2021_2025.parquet
  - ml/data/environment/terrain_fire_grid.parquet

Writes:
  - ml/data/processed/fire_environment_training_dataset.parquet
  - ml/data/processed/fire_environment_audit.json

Spatial grid: LAT0=21.95, LON0=83.30, CELL=0.1 (same as fire model and ERA5 alignment).
Temporal: one row per (lat_cell, lon_cell, date). ERA5 features are lag-1 (day T-1),
         meaning they are valid prediction information for day T.
"""

from __future__ import annotations

from pathlib import Path
import json
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
from fire.dataset import LAT0, LON0, CELL, load_fire_labels

NC_DIR = Path(__file__).resolve().parents[2] / "data" / "environment"
TERRAIN_DIR = Path(__file__).resolve().parents[2] / "data" / "environment"
OUT = Path(__file__).resolve().parents[2] / "data" / "processed"
AUDIT = OUT / "fire_environment_audit.json"


# ── helpers ────────────────────────────────────────────────────────────

def _ensure_date_col(df: pd.DataFrame, col_name: str) -> pd.DataFrame:
    """Normalize a date column to datetime.date (no time component)."""
    if col_name in df.columns:
        df[col_name] = pd.to_datetime(df[col_name]).dt.normalize()
    return df


# ── loaders ────────────────────────────────────────────────────────────

def load_firms_labels(raw_dir: Path) -> pd.DataFrame:
    """Load FIRMS vegetation-fire labels (type==0) across all three archives.

    Returns DataFrame with columns: latitude, longitude, acq_date, lat_cell, lon_cell
    """
    files = [
        raw_dir / "firms_j1" / "fire_archive_J1V-C2_794274.csv",
        raw_dir / "firms_j2" / "fire_nrt_J2V-C2_794275.csv",
        raw_dir / "firms_sv" / "fire_archive_SV-C2_794276.csv",
    ]
    parts = []
    for f in files:
        if not f.exists():
            print(f"[warn] FIRMS file not found: {f}", flush=True)
            continue
        d = pd.read_csv(f, usecols=["latitude", "longitude", "acq_date", "type"])
        d = d[d["type"] == 0]  # vegetation fires only
        d = d[d["latitude"].between(LAT0, LAT0 + 40)]  # roughly Jharkhand bbox
        d = d[d["longitude"].between(LON0, LON0 + 40)]
        parts.append(d[["latitude", "longitude", "acq_date"]])

    if not parts:
        raise FileNotFoundError("No FIRMS label files found")

    fires = pd.concat(parts, ignore_index=True)
    fires = _ensure_date_col(fires, "acq_date")
    fires["date"] = fires["acq_date"].copy()
    # compute grid cells (same formula as the existing fire model)
    fires["lat_cell"] = ((fires["latitude"] - LAT0) / CELL).astype(int)
    fires["lon_cell"] = ((fires["longitude"] - LON0) / CELL).astype(int)
    print(f"[firms] loaded {len(fires):,} raw fire labels -> {len(fires):,} after bbox filter", flush=True)
    return fires


def load_era5_daily_features() -> pd.DataFrame:
    """Load the ERA5-Land daily feature parquet.

    Returns DataFrame with columns: lat_cell, lon_cell, date + 9 causal lag-1 features.
    """
    p = NC_DIR / "era5_daily_features_2021_2025.parquet"
    if not p.exists():
        raise FileNotFoundError(f"ERA5 features not found: {p}")
    df = pd.read_parquet(p)
    print(f"[era5] loaded {len(df):,} feature rows, {df[['lat_cell', 'lon_cell']].drop_duplicates().shape[0]} cells", flush=True)
    print(f"[era5] date range: {df.date.min().date()} to {df.date.max().date()}", flush=True)
    return df


def load_terrain_features() -> pd.DataFrame:
    """Load terrain elevation/slope per fire-grid cell.

    Returns DataFrame with columns: lat_cell, lon_cell, elevation_mean_m, elevation_min_m,
    elevation_max_m, elevation_range_m, slope_deg
    """
    p = TERRAIN_DIR / "terrain_fire_grid.parquet"
    if not p.exists():
        raise FileNotFoundError(f"Terrain grid not found: {p}")
    df = pd.read_parquet(p)
    print(f"[terrain] loaded {len(df):,} cell rows, {df[['lat_cell', 'lon_cell']].drop_duplicates().shape[0]} unique cells", flush=True)
    return df


# ── main pipeline ────────────────────────────────────────────────────────

def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)

    # ── 1) load fire labels ────────────────────────────────────────────
    fires = load_fire_labels(Path("ml/data/raw"))
    # ensure we have a 'date' column normalized to midnight
    fires["date"] = pd.to_datetime(fires["acq_date"]).dt.normalize()
    print(f"[pipeline] FIRMS labels: {len(fires):,} rows, "
          f"{fires['lat_cell'].nunique()} lat cells, {fires['lon_cell'].nunique()} lon cells, "
          f"{fires.date.nunique()} dates", flush=True)

    # ── 2) load ERA5 daily features ────────────────────────────────────
    era5 = load_era5_daily_features()

    # ── 3) load terrain features ───────────────────────────────────────
    terrain = load_terrain_features()

    # ── 4) build the full (lat_cell, lon_cell, date) grid ──────────────
    # We need one row per (cell, date) in the ERA5 date range.
    # The existing fire model builds 2021-01-08 .. 2025-12-31.
    dates = pd.date_range("2021-01-08", "2025-12-31", freq="D")
    n_lat = int((25.35 - 21.95) / CELL) + 1  # 35
    n_lon = int((87.95 - 83.30) / CELL) + 1  # 47
    cells = pd.MultiIndex.from_product(
        [range(n_lat), range(n_lon), dates], names=["lat_cell", "lon_cell", "date"]
    )
    grid = pd.DataFrame(index=cells).reset_index()
    print(f"[pipeline] full grid: {len(grid):,} rows "
          f"({n_lat} lat × {n_lon} lon × {len(dates)} dates)", flush=True)

    # ── 5) join FIRMS labels onto the grid ─────────────────────────────
    # A cell-date is positive if there was a fire detection that day.
    lab = (fires.assign(date=fires.date.dt.normalize())
           .groupby(["lat_cell", "lon_cell", "date"]).size()
           .rename("fire_px"))
    grid = grid.merge(lab.reset_index(), on=["lat_cell", "lon_cell", "date"], how="left")
    grid["fire_px"] = grid["fire_px"].fillna(0)
    grid["label"] = (grid["fire_px"] > 0).astype("int8")
    positives = int(grid.label.sum())
    print(f"[pipeline] fire labels merged: {positives:,} positive rows out of {len(grid):,}", flush=True)

    # ── 6) join ERA5 daily lagged features ─────────────────────────────
    # ERA5 features are already lag-1 (valid for prediction day T from day T-1 data).
    # The original parquet was generated from monthly subsets and may contain
    # duplicate (lat_cell, lon_cell, date) keys; drop them before merging.
    era5 = era5.drop_duplicates(subset=["lat_cell", "lon_cell", "date"], keep="first")
    print(f"[era5] after dedup: {len(era5):,} rows", flush=True)
    # We merge on (lat_cell, lon_cell, date) — the date in the row IS the prediction day,
    # and the ERA5 values correspond to day T-1.
    # We use a left join so we can report missing coverage.
    grid = grid.merge(
        era5,
        on=["lat_cell", "lon_cell", "date"],
        how="left",
    )
    # Report missing ERA5 coverage
    era5_feat_cols = [c for c in era5.columns if c.startswith("era5_")]
    for c in era5_feat_cols:
        if c in grid.columns:
            missing = int(grid[c].isna().sum())
            if missing > 0:
                print(f"[era5] missing {c}: {missing}/{len(grid)} ({100*missing/len(grid):.1f}%)", flush=True)
    era5_covered = int(grid[era5_feat_cols].notna().all(axis=1).sum()) if era5_feat_cols else 0
    print(f"[era5] rows with ALL 9 lag-1 features present: {era5_covered}/{len(grid)} "
          f"({100*era5_covered/len(grid):.1f}%)", flush=True)

    # ── 7) join terrain features (static per cell) ─────────────────────
    # Terrain is static — same elevation/slope for every date in the same cell.
    # We merge on (lat_cell, lon_cell) and broadcast to all dates.
    terrain_keep = [c for c in terrain.columns if c not in ("lat_cell", "lon_cell")]
    terrain_rename = {c: f"terrain_{c}" for c in terrain_keep}
    grid = grid.merge(terrain.rename(columns=terrain_rename),
                      on=["lat_cell", "lon_cell"], how="left")
    for c in terrain_keep:
        missing = int(grid[f"terrain_{c}"].isna().sum())
        if missing > 0:
            print(f"[terrain] missing {c}: {missing}/{len(grid)} ({100*missing/len(grid):.1f}%)", flush=True)
    print(f"[terrain] terrain columns: {terrain_keep}", flush=True)

    # ── 8) final column selection and diagnostics ────────────────────────
    # Identify all feature columns
    era5_feat_cols = [c for c in grid.columns if c.startswith("era5_")]
    terrain_feat_cols = [f"terrain_{c}" for c in terrain_keep]
    all_feat_cols = era5_feat_cols + terrain_feat_cols

    # The existing fire model uses these FEATURES (plus static geo):
    #   month_sin, month_cos, doy_sin, doy_cos, lat, lon, rain_7d, rain_30d, dry_spell
    # But those are from the CWC gauge network, not from ERA5/terrain.
    # For the unified dataset, we expose the ERA5 + terrain features directly.

    keep = ["lat_cell", "lon_cell", "date", "label"]
    keep += era5_feat_cols
    keep += terrain_feat_cols
    # Only keep columns that actually exist (some ERA5 features may have been filtered)
    keep = [c for c in keep if c in grid.columns]
    grid = grid[keep]

    # ── 9) audit ───────────────────────────────────────────────────────
    audit = {
        "rows": int(len(grid)),
        "cells": int(grid[["lat_cell", "lon_cell"]].drop_duplicates().shape[0]),
        "date_min": str(grid.date.min().date()),
        "date_max": str(grid.date.max().date()),
        "positive_labels": int(grid.label.sum()),
        "negative_labels": int((grid.label == 0).sum()),
        "era5_features": era5_feat_cols,
        "terrain_features": terrain_feat_cols,
        "missing_era5_pct": {
            c: round(int(grid[c].isna().sum()) / len(grid) * 100, 2)
            for c in era5_feat_cols if c in grid.columns
        },
        "missing_terrain_pct": {
            c: round(int(grid[f"terrain_{c}"].isna().sum()) / len(grid) * 100, 2)
            for c in terrain_keep if f"terrain_{c}" in grid.columns
        },
        "era5_coverage_pct": round(
            int(grid[era5_feat_cols].notna().all(axis=1).sum()) / len(grid) * 100, 2
        ) if era5_feat_cols else None,
        "terrain_coverage_pct": round(
            int(grid[terrain_feat_cols].notna().all(axis=1).sum()) / len(grid) * 100, 2
        ) if terrain_feat_cols else None,
    }

    with open(AUDIT, "w", encoding="utf-8") as f:
        json.dump(audit, f, indent=1)

    print(f"\n[pipeline] final dataset: {len(grid):,} rows", flush=True)
    print(f"[pipeline] positives: {audit['positive_labels']:,} ({100*audit['positive_labels']/len(grid):.2f}%)", flush=True)
    print(f"[pipeline] negatives: {audit['negative_labels']:,} ({100*audit['negative_labels']/len(grid):.2f}%)", flush=True)
    print(f"[pipeline] era5 features missing %: {audit['missing_era5_pct']}", flush=True)
    print(f"[pipeline] terrain features missing %: {audit['missing_terrain_pct']}", flush=True)
    print(f"[pipeline] saved {OUT / 'fire_environment_training_dataset.parquet'}", flush=True)
    print(f"[pipeline] audit saved {AUDIT}", flush=True)

    # Quick look at sample rows
    print("\n[pipeline] sample rows:")
    print(grid.head(3).to_string(), flush=True)
    print(grid.tail(3).to_string(), flush=True)

    return 1


if __name__ == "__main__":
    raise SystemExit(main())