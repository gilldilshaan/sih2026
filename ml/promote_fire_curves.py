"""Regenerate per-zone fire susceptibility curves with the ENHANCED model (v2)
and write versioned serving artifacts (baseline curves are kept untouched).

Climatological inputs per mm-dd (train years only): rain_7d/30d/dry_spell from
the gauge series AND lag-1 POWER weather (T2M / T2M_MAX / RH2M / WS2M / GWETROOT)
means — no real-time weather is claimed.

Output: artifacts/fire_zone_susceptibility_v2.json (+ copy instructions for
backend/artifacts in the report).
"""

from __future__ import annotations

import json
import shutil
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from src.fire.dataset import FEATURES as BASE_FEATURES, build_fire_dataset
from src.utils.config import artifacts_dir

RAW_DIR = Path(__file__).resolve().parent / "data" / "raw"
ENV = Path(__file__).resolve().parent / "data" / "environment"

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

FULL = BASE_FEATURES + [
    "power_t2m_lag1", "power_t2m_max_lag1", "power_rh2m_lag1",
    "power_ws2m_lag1", "power_rh2m_7d", "gwetroot_lag1",
    "elevation_mean_m", "slope_deg",
]


def main() -> int:
    art = artifacts_dir()
    bundle = joblib.load(art / "fire_enhanced" / "fire_model_enhanced.joblib")
    model = bundle["model"]

    ds = build_fire_dataset(RAW_DIR)
    tr = ds.df[pd.to_datetime(ds.df["date"]).dt.year <= 2023].copy()
    tr["mmdd"] = pd.to_datetime(tr["date"]).dt.strftime("%m-%d")

    power = pd.read_parquet(ENV / "power_jharkhand_daily_2021_2025.parquet")
    power["date"] = pd.to_datetime(power["date"]) - pd.Timedelta(days=1)  # lag-1 climatology
    power["mmdd"] = power["date"].dt.strftime("%m-%d")
    pclim = power.groupby("mmdd")[["T2M", "T2M_MAX", "RH2M", "WS2M", "GWETROOT"]].mean()
    terrain = pd.read_parquet(ENV / "terrain_fire_grid.parquet").set_index(["lat_cell", "lon_cell"])

    doy = pd.date_range("2001-01-01", "2001-12-31", freq="D")
    curves = {}
    for zone, (lat, lon) in ZONES.items():
        la = int((lat - 21.95) / 0.1)
        lo = int((lon - 83.30) / 0.1)
        cell_rows = tr[(tr.lat_cell == la) & (tr.lon_cell == lo)]
        c = cell_rows.assign(mmdd=cell_rows["mmdd"]) \
                     .groupby("mmdd")[["rain_7d", "rain_30d", "dry_spell"]].mean()
        t = terrain.loc[(la, lo)]
        entries = {}
        for d in doy:
            k = d.strftime("%m-%d")
            r = c.loc[k] if k in c.index else c.mean()
            w = pclim.loc[k] if k in pclim.index else pclim.mean()
            x = pd.DataFrame([{
                "month_sin": np.sin(2 * np.pi * d.month / 12),
                "month_cos": np.cos(2 * np.pi * d.month / 12),
                "doy_sin": np.sin(2 * np.pi * d.dayofyear / 365.25),
                "doy_cos": np.cos(2 * np.pi * d.dayofyear / 365.25),
                "lat": lat, "lon": lon,
                "rain_7d": r["rain_7d"], "rain_30d": r["rain_30d"], "dry_spell": r["dry_spell"],
                "power_t2m_lag1": w["T2M"], "power_t2m_max_lag1": w["T2M_MAX"],
                "power_rh2m_lag1": w["RH2M"], "power_ws2m_lag1": w["WS2M"],
                "power_rh2m_7d": w["RH2M"], "gwetroot_lag1": w["GWETROOT"],
                "elevation_mean_m": t["elevation_mean_m"], "slope_deg": t["slope_deg"],
            }])[FULL]
            entries[k] = round(float(model.predict_proba(x)[0, 1]), 4)
        curves[zone] = {"lat": lat, "lon": lon, "curve": entries}

    payload = {
        "version": "fire-susceptibility-v2.0-enhanced",
        "note": ("Daily fire-occurrence susceptibility per zone from the ENHANCED "
                 "model (FIRMS + CWC gauge rainfall + NASA POWER weather/soil + "
                 "terrain) under climatological inputs. Seasonal intelligence, not "
                 "real-time detection. Real-time: FIRMS hotspots + node rule engine."),
        "baseline_daily_rate": 0.0389,
        "zones": curves,
    }
    (art / "fire_zone_susceptibility_v2.json").write_text(json.dumps(payload, indent=1),
                                                          encoding="utf-8")
    shutil.copy(art / "fire_zone_susceptibility_v2.json",
                Path(__file__).resolve().parent.parent / "backend" / "artifacts" /
                "fire_zone_susceptibility_v2.json")
    print("fire_zone_susceptibility_v2.json written (ml + backend artifacts)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
