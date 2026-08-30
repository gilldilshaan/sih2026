"""MODIS ingestion for the fire model — organize AppEEARS GeoTIFFs + stack.

Products (downloaded via AppEEARS, Jharkhand subset):
  MOD11A2.061  8-day LST (LST_Day_1km, Kelvin × 50; QC_Day quality)  2020-2025
  MCD12Q1.061  annual Land Cover Type (LC_Type1 IGBP + LC_Prop1-3 + QC) 2021-2024

Organize:  ml/data/raw/modis/{lst_day, lst_qc, landcover}/
Stack:     ml/data/environment/modis_lst_8day.nc        (time, y, x) °C
           ml/data/environment/modis_landcover.nc       (year, y, x) IGBP class
Dedupe:    AppEEARS "(1)" duplicate filenames are ignored (canonical kept).
"""

from __future__ import annotations

import re
import shutil
from datetime import datetime, timedelta
from pathlib import Path

import numpy as np
import pandas as pd
import xarray as xr

DOWNLOADS = Path(r"C:/Users/gilld/Downloads")
RAW = Path(__file__).resolve().parents[2] / "data" / "raw" / "modis"
ENV = Path(__file__).resolve().parents[2] / "data" / "environment"


def doy_to_date(doy_tag: str) -> pd.Timestamp:
    m = re.search(r"doy(\d{4})(\d{3})", doy_tag)
    return pd.Timestamp(datetime(int(m.group(1)), 1, 1) + timedelta(days=int(m.group(2)) - 1))


def organize() -> dict:
    counts = {"lst_day": 0, "lst_qc": 0, "landcover": 0}
    for sub in counts:
        (RAW / sub).mkdir(parents=True, exist_ok=True)
    for f in DOWNLOADS.glob("MOD11A2.061_LST_Day_1km_*.tif"):
        if "(" in f.name:
            continue  # AppEEARS duplicate
        shutil.copy2(f, RAW / "lst_day" / f.name)
        counts["lst_day"] += 1
    for f in DOWNLOADS.glob("MOD11A2.061_QC_Day_*.tif"):
        if "(" in f.name:
            continue
        shutil.copy2(f, RAW / "lst_qc" / f.name)
        counts["lst_qc"] += 1
    for pat in ("MCD12Q1.061_LC_Type1_*", "MCD12Q1.061_LC_Prop1_*", "MCD12Q1.061_LC_Prop2_*",
                "MCD12Q1.061_LC_Prop3_*", "MCD12Q1.061_QC_*"):
        for f in (DOWNLOADS / "New folder").glob(pat):
            if "(" in f.name:
                continue
            shutil.copy2(f, RAW / "landcover" / f.name)
            counts["landcover"] += 1
    return counts


def _stack(paths: list[Path], date_fn, scale: float = 1.0) -> xr.Dataset:
    layers, times = [], []
    ref = None
    for f in sorted(paths, key=lambda p: date_fn(p.name)):
        da = xr.open_dataarray(f, engine="rasterio", masked=False).squeeze(drop=True)
        if ref is None:
            ref = da
        else:
            # grids must match (same AppEEARS subset); assert alignment
            assert da.sizes["y"] == ref.sizes["y"] and da.sizes["x"] == ref.sizes["x"], f.name
            assert np.allclose(da.x.values, ref.x.values), f.name
        layers.append((da.values * scale).astype(np.float32))
        times.append(np.datetime64(date_fn(f.name)))
    cube = np.stack(layers)
    return xr.Dataset(
        {"band": (("time", "y", "x"), cube)},
        coords={"time": np.array(times), "y": ref.y.values, "x": ref.x.values},
    )


def main() -> int:
    counts = organize()
    print(f"organized: {counts}")

    ENV.mkdir(parents=True, exist_ok=True)

    lst = _stack(sorted((RAW / "lst_day").glob("*.tif")),
                 lambda n: doy_to_date(n), scale=0.02)  # K×0.02 → K; then → °C below
    lst = lst - 273.15
    lst = lst.rename({"band": "lst_c"})
    lst.to_netcdf(ENV / "modis_lst_8day.nc")
    t = pd.DatetimeIndex(lst.time.values)
    print(f"LST stack: {lst.sizes['time']} composites {t.min().date()} .. {t.max().date()} "
          f"| grid {lst.sizes['y']}x{lst.sizes['x']} | "
          f"range {float(lst.lst_c.min()):.1f}..{float(lst.lst_c.max()):.1f} °C")

    lc = _stack(sorted((RAW / "landcover").glob("MCD12Q1.061_LC_Type1_*.tif")),
                lambda n: doy_to_date(n))
    lc = lc.rename({"band": "lc_type1"}).astype(np.int16)
    lc.to_netcdf(ENV / "modis_landcover.nc")
    ty = pd.DatetimeIndex(lc.time.values)
    vals, cnts = np.unique(lc.lc_type1.values[~np.isnan(lc.lc_type1.values.astype(float))],
                           return_counts=True) if lc.dtype.kind == "f" else (
        np.unique(lc.lc_type1.values, return_counts=True))
    print(f"LandCover stack: {lc.sizes['time']} years {ty.min().date()} .. {ty.max().date()} "
          f"| classes: {dict(zip(vals.tolist(), cnts.tolist()))}")
    print("MODIS STACK COMPLETE")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
