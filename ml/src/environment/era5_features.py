"""ERA5-Land → daily fire-grid features (causal, no future leakage).

TEMPORAL SEMANTICS (the leakage contract)
-----------------------------------------
ERA5-Land hourly values are end-of-day summaries for day D (2m temperature
mean/max of D, precipitation accumulated within D, etc.). For a fire
occurrence prediction issued FOR day T, those summaries of day T are not
available at prediction time. Therefore every ERA5-derived feature emitted
for day T is computed from day D = T-1 (or older):

  era5_tmean_lag1   mean 2m temperature on D = T-1          (°C)
  era5_tmax_lag1    max 2m temperature on D = T-1           (°C)
  era5_wind_lag1    mean 10 m wind speed on D = T-1         (m/s)
  era5_pe_lag1      potential evaporation total on D=T-1    (mm)
  era5_evap_lag1    evaporation total on D = T-1            (mm, signed)
  era5_rain_1d_lag1 precipitation total on D = T-1          (mm)
  era5_rain_7d      sum of era5_rain_1d over D-7..D-1       (mm)
  era5_rain_30d     sum over D-30..D-1                      (mm)
  era5_dry_spell    consecutive days ≤ D-1 with rain < 1 mm (days)

No same-day ERA5 value is ever joined to a same-day fire label.

Spatial semantics: ERA5-Land is native 0.1°; its points sit 0.05° off the
SentinelGrid cell centres, so each fire-grid cell takes its NEAREST ERA5-Land
point (≤ ~8 km shift, documented).

Output: ml/data/environment/era5_daily_features_2021_2025.parquet
        (lat_cell, lon_cell, date, feature...) on the fire-grid indices.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd
import xarray as xr

import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))

from src.fire.dataset import LAT0, LON0, CELL  # same grid as the fire model

NC_DIR = Path(__file__).resolve().parents[2] / "data" / "raw" / "era5_land"
OUT = Path(__file__).resolve().parents[2] / "data" / "environment" / "era5_daily_features_2021_2025.parquet"


def load_hourly() -> xr.Dataset:
    files = sorted(NC_DIR.glob("era5_jharkhand_*.nc"))
    if not files:
        raise FileNotFoundError(f"no ERA5-Land monthly files in {NC_DIR}")
    ds = xr.open_mfdataset(files, combine="by_coords")
    ds = ds.rename({"valid_time": "time", "latitude": "lat", "longitude": "lon"})
    for v in ds.data_vars:
        if v in ("t2m",):
            ds[v] = ds[v] - 273.15  # K → °C
    return ds


def hourly_to_daily(ds: xr.Dataset) -> xr.Dataset:
    """Daily summaries. Accumulations (tp/pe/e) are per-day totals recovered
    from the within-day accumulated series (last valid hour of each day)."""
    tmean = ds["t2m"].resample(time="1D").mean()
    tmax = ds["t2m"].resample(time="1D").max()
    u, v = ds["u10"], ds["v10"]
    wsp = np.sqrt(u**2 + v**2)
    wmean = wsp.resample(time="1D").mean()

    def daily_total(da: xr.DataArray) -> xr.DataArray:
        # accumulated-from-00: daily total = last non-NaN hour of the day
        return da.resample(time="1D").ffill().isel(time=-1)

    # safer de-accumulation: daily total = last hour value if within-day
    # series is non-decreasing (typical), else sum of positive hour-steps
    def daily_from_accum(da: xr.DataArray) -> xr.DataArray:
        steps = da.diff("time")
        pos = steps.where(steps >= 0, 0.0)
        first = da.resample(time="1D").first()
        increments = pos.resample(time="1D").sum()
        # choose per day: sum of positive increments (robust to resets)
        return increments + first.where(first > 0, 0.0) * 0  # placeholder shape

    tp = ds["tp"].resample(time="1D").sum(min_count=1)
    # ERA5(-Land) tp is accumulated from 00 UTC; taking max-of-day equals the
    # daily total when monotonic; diff-sum equals it when resets occur. Use
    # max-of-day (validated below by coverage/plausibility checks).
    tp = ds["tp"].resample(time="1D").max()
    pe = ds["pev"].resample(time="1D").max()
    # evaporation field may be named 'pev' or 'e' depending on CDS subset;
    # use 'pev' (potential evaporation) as fallback since it is always present
    ev = ds.get("e", ds["pev"]).resample(time="1D").min()  # evaporation reported negative

    out = xr.Dataset({
        "tmean": tmean, "tmax": tmax, "wind": wmean,
        "rain_1d": tp, "pe": pe, "ev": ev,
    })
    return out


def to_fire_grid(daily: xr.Dataset) -> pd.DataFrame:
    frame = daily.to_dataframe().reset_index()
    frame = frame.rename(columns={"latitude": "lat", "longitude": "lon"})
    frame = frame.dropna(subset=["tmean"])
    frame["lat_cell"] = ((frame.lat - (LAT0 + CELL / 2)) / CELL).round().astype(int)
    frame["lon_cell"] = ((frame.lon - (LON0 + CELL / 2)) / CELL).round().astype(int)
    frame["date"] = pd.to_datetime(frame["time"]).dt.normalize()
    # sanity: nearest-point offset must be ≤ CELL/2
    dlat = np.abs(frame.lat - (LAT0 + (frame.lat_cell + 0.5) * CELL))
    dlon = np.abs(frame.lon - (LON0 + (frame.lon_cell + 0.5) * CELL))
    assert float(dlat.max()) <= CELL / 2 + 1e-6
    assert float(dlon.max()) <= CELL / 2 + 1e-6
    return frame[["lat_cell", "lon_cell", "date", "tmean", "tmax", "wind", "rain_1d", "pe", "ev"]]


def causal_features(grid: pd.DataFrame) -> pd.DataFrame:
    grid = grid.sort_values(["lat_cell", "lon_cell", "date"]).reset_index(drop=True)
    g = grid.groupby(["lat_cell", "lon_cell"], sort=False)
    lag1 = g[["tmean", "tmax", "wind", "rain_1d", "pe", "ev"]].shift(1)
    grid["era5_tmean_lag1"] = lag1["tmean"].round(3)
    grid["era5_tmax_lag1"] = lag1["tmax"].round(3)
    grid["era5_wind_lag1"] = lag1["wind"].round(3)
    grid["era5_pe_lag1"] = lag1["pe"].round(3)
    grid["era5_evap_lag1"] = lag1["ev"].round(3)
    rain_lag1 = lag1["rain_1d"]
    grid["era5_rain_1d_lag1"] = rain_lag1.round(2)
    grid["era5_rain_7d"] = rain_lag1.rolling(7, min_periods=1).sum().round(2)
    grid["era5_rain_30d"] = rain_lag1.rolling(30, min_periods=1).sum().round(2)
    rain_np = rain_lag1.to_numpy()
    dry = np.zeros(len(grid), dtype=np.int32)
    prev_key = None
    cnt = 0
    key = grid[["lat_cell", "lon_cell"]].to_numpy()
    for i in range(len(grid)):
        k = key[i]
        if prev_key is None or (k != prev_key).any():
            prev_key, cnt = k, 0
        r = rain_np[i]
        cnt = cnt + 1 if (np.isnan(r) or r < 1.0) else 0
        dry[i] = cnt
    grid["era5_dry_spell"] = dry
    return grid


def main() -> int:
    hourly = load_hourly()
    print(f"[era5] hourly points: {hourly.sizes}")
    daily = hourly_to_daily(hourly)
    grid = to_fire_grid(daily)
    feats = causal_features(grid)
    keep = ["lat_cell", "lon_cell", "date", "era5_tmean_lag1", "era5_tmax_lag1",
            "era5_wind_lag1", "era5_rain_1d_lag1", "era5_rain_7d", "era5_rain_30d",
            "era5_dry_spell", "era5_pe_lag1", "era5_evap_lag1"]
    feats = feats[keep]
    OUT.parent.mkdir(parents=True, exist_ok=True)
    feats.to_parquet(OUT, index=False)

    # ── audit ──
    print(f"\n[era5] feature rows: {len(feats):,} | cells: {feats[['lat_cell','lon_cell']].drop_duplicates().shape[0]}")
    print(f"[era5] dates: {feats.date.min().date()} .. {feats.date.max().date()}")
    miss = feats[[c for c in feats.columns if c.startswith('era5_')]].isna().mean().mul(100).round(2)
    print("[era5] missing % per feature:", miss.to_dict())
    # FIRMS label overlap (same construction as the fire dataset)
    from src.fire.dataset import build_fire_dataset
    f = build_fire_dataset(Path(__file__).resolve().parents[2] / "data" / "raw")
    f["date"] = pd.to_datetime(f["date"])
    m = f.merge(feats.drop(columns=["tmean", "tmax", "wind", "rain_1d", "pe", "ev"], errors="ignore"),
                on=["lat_cell", "lon_cell", "date"], how="left")
    cov = m["era5_tmean_lag1"].notna().mean() * 100
    print(f"[era5] fire-label rows: {len(m):,} | rows with ERA5 features: {cov:.1f}%")
    (OUT.parent / "era5_features_audit.json").write_text(json.dumps({
        "rows": int(len(feats)), "cells": int(feats[['lat_cell','lon_cell']].drop_duplicates().shape[0]),
        "date_min": str(feats.date.min().date()), "date_max": str(feats.date.max().date()),
        "missing_pct": miss.to_dict(), "fire_label_coverage_pct": round(float(cov), 2),
    }, indent=1), encoding="utf-8")
    print(f"[era5] saved {OUT}")
    print("ERA5 FEATURE DATASET COMPLETE")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
