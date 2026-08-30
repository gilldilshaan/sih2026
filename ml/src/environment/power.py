"""Fetch NASA POWER daily regional data for the Jharkhand pilot bbox.

Source: NASA POWER Data Access Viewer API (power.larc.nasa.gov), community AG,
daily temporal resolution. Official NASA product (MERRA-2 assimilation),
documented provenance; free access, no key. Causal handling in features is
implemented downstream (lag-1 / rolling windows ending before the prediction
day).

Output: ml/data/environment/power_jharkhand_daily_2021_2025.parquet
(columns: date, lat, lon, T2M, T2M_MAX, T2M_MIN, RH2M, WS2M, PRECTOTCORR, GWETROOT)
"""

from __future__ import annotations

import json
import time
import urllib.request
from pathlib import Path

import pandas as pd

PARAMS = ["T2M", "T2M_MAX", "T2M_MIN", "RH2M", "WS2M", "PRECTOTCORR", "GWETROOT"]
LAT_MIN, LAT_MAX = 21.0, 25.4
LON_MIN, LON_MAX = 83.3, 88.0
START, END = "20210101", "20251231"
OUT = Path(__file__).resolve().parents[2] / "data" / "environment" / "power_jharkhand_daily_2021_2025.parquet"


def fetch_param(param: str, start: str, end: str) -> pd.DataFrame:
    url = (
        "https://power.larc.nasa.gov/api/temporal/daily/regional"
        f"?parameters={param}&community=AG"
        f"&longitude-min={LON_MIN}&longitude-max={LON_MAX}"
        f"&latitude-min={LAT_MIN}&latitude-max={LAT_MAX}"
        f"&start={start}&end={end}&format=JSON"
    )
    for attempt in range(3):
        try:
            with urllib.request.urlopen(url, timeout=600) as r:
                d = json.loads(r.read())
            break
        except Exception as exc:  # retry transient failures
            if attempt == 2:
                raise
            print(f"  [{param} {start[:4]}] attempt {attempt+1} failed ({exc!r:.80}) — retrying")
            time.sleep(5)
    # regional responses are GeoJSON: one Point feature per grid cell,
    # properties.parameter = {PARAM: {YYYYMMDD: value}}
    rows = []
    for feat in d["features"]:
        lon, lat, _ = feat["geometry"]["coordinates"]
        par = feat["properties"]["parameter"].get(param, {})
        for day, val in par.items():
            rows.append((day, lat, lon, val))
    df = pd.DataFrame(rows, columns=["date", "lat", "lon", param])
    df["date"] = pd.to_datetime(df["date"], format="%Y%m%d")
    # POWER fill values (-999) → NaN
    df[param] = df[param].where(df[param] > -100)
    return df


def main() -> int:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    years = [2021, 2022, 2023, 2024, 2025]
    merged = None
    for p in PARAMS:
        parts = []
        for y in years:
            t0 = time.perf_counter()
            df = fetch_param(p, f"{y}0101", f"{y}1231")
            parts.append(df)
            print(f"  {p:<12} {y}: {len(df):>5} rows ({time.perf_counter()-t0:.0f}s)", flush=True)
            time.sleep(3)  # polite pacing
        df = pd.concat(parts, ignore_index=True)
        nulls = int(df[p].isna().sum())
        print(f"  {p:<12} total {len(df):>6} rows (missing {nulls})", flush=True)
        merged = df if merged is None else merged.merge(df, on=["date", "lat", "lon"], how="outer")
    merged = merged.dropna(subset=["lat", "lon"]).reset_index(drop=True)
    merged.to_parquet(OUT, index=False)
    print(f"saved {OUT} — {len(merged):,} rows, "
          f"grid points {merged[['lat','lon']].drop_duplicates().shape[0]}, "
          f"range {merged.date.min().date()} .. {merged.date.max().date()}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
