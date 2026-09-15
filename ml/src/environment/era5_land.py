"""ERA5-Land hourly downloader (CDS) — Jharkhand pilot bbox, month-by-month.

Dataset: reanalysis-era5-land (Copernicus CDS). Credentials come from the
standard local ~/.cdsapirc (cdsapi reads it automatically) — nothing here
hardcodes tokens. One request per year/month; resumable (existing valid files
are skipped); retries on transient failures.

Output: data/raw/era5_land/era5_jharkhand_YYYY_MM.nc
"""

from __future__ import annotations

import calendar
import time
from pathlib import Path

import numpy as np

OUT_DIR = Path(__file__).resolve().parents[2] / "data" / "raw" / "era5_land"
YEARS = range(2021, 2026)
VARIABLES = [
    "2m_temperature",
    "total_precipitation",
    "10m_u_component_of_wind",
    "10m_v_component_of_wind",
    "potential_evaporation",
    "evaporation",
]
AREA = [25.35, 83.30, 21.95, 87.95]  # N, W, S, E
HOURS = [f"{h:02d}:00" for h in range(24)]
DATASET = "reanalysis-era5-land"


def _validate(path: Path, year: int, month: int) -> bool:
    try:
        import netCDF4
        with netCDF4.Dataset(path) as nc:
            n_days = calendar.monthrange(year, month)[1]
            if "time" not in nc.dimensions and "valid_time" not in nc.dimensions:
                return False
            tname = "time" if "time" in nc.dimensions else "valid_time"
            n_t = len(nc.dimensions[tname])
            return n_t >= n_days * 24 - 1  # allow a single dropped hour
    except Exception:
        return False


def main() -> int:
    import cdsapi

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    client = cdsapi.Client(quiet=True)
    months = [(y, m) for y in YEARS for m in range(1, 13)]
    total = len(months)
    done = skipped = failed = 0

    for i, (year, month) in enumerate(months, 1):
        out = OUT_DIR / f"era5_jharkhand_{year}_{month:02d}.nc"
        print(f"[{i}/{total}] Downloading {year}-{month:02d} ...", flush=True)
        if out.exists() and _validate(out, year, month):
            print(f"[{i}/{total}] SKIP (already valid)", flush=True)
            skipped += 1
            # pause between skips too, for consistency
            time.sleep(5)
            continue
        days = list(range(1, calendar.monthrange(year, month)[1] + 1))
        request = {
            "variable": VARIABLES,
            "year": str(year),
            "month": f"{month:02d}",
            "day": [f"{d:02d}" for d in days],
            "time": HOURS,
            "area": AREA,
            "data_format": "netcdf",
            "download_format": "unarchived",
        }
        ok = False
        for attempt in range(1, 6):
            try:
                client.retrieve(DATASET, request).download(str(out))
                if _validate(out, year, month):
                    ok = True
                    break
                print(f"[{i}/{total}] file failed validation — re-downloading", flush=True)
                out.unlink(missing_ok=True)
            except Exception as exc:
                msg = str(exc)
                print(f"[{i}/{total}] attempt {attempt} failed: {msg[:160]}", flush=True)
                out.unlink(missing_ok=True)
                if "licence" in msg.lower() or "license" in msg.lower():
                    print("  ACTION REQUIRED: accept the ERA5-Land licence once at "
                          "https://cds.climate.copernicus.eu/datasets/reanalysis-era5-land "
                          "(logged in), then re-run.", flush=True)
                    return 1
                # exponential back-off: 30, 60, 120, 180 s (capped at 180s)
                wait = min(30 * attempt, 180)
                print(f"  retrying in {wait}s...", flush=True)
                time.sleep(wait)
        if ok:
            done += 1
            print(f"[{i}/{total}] OK", flush=True)
        else:
            failed += 1
            print(f"[{i}/{total}] FAILED after retries", flush=True)
        # polite pause between month requests (avoid CDS rate-limiting)
        if i < total:
            print(f"  pausing 10s before next month...", flush=True)
            time.sleep(10)

    print(f"ERA5-Land download complete: {done} downloaded, {skipped} skipped, "
          f"{failed} failed -> {OUT_DIR}")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
