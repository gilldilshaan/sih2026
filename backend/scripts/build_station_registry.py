"""Regenerate app/station_registry.json from the training data + artifacts.

Run from backend/ with the ML venv (needs pandas):
    ../ml/.venv/Scripts/python scripts/build_station_registry.py
"""
import json
from pathlib import Path

import pandas as pd

ML = Path(__file__).resolve().parents[2] / "ml"
RAW = ML / "data" / "raw" / "tinyml" / "rwl_tel_hr_cwc_003_2021_2025.csv"
THRESHOLDS = ML / "artifacts" / "station_thresholds.csv"
OUT = Path(__file__).resolve().parents[1] / "app" / "station_registry.json"

wl = pd.read_csv(RAW, usecols=["Station", "State", "District", "River", "Basin",
                               "Latitude", "Longitude", "RL_of_zeroGauge"], low_memory=False)
meta = wl.groupby("Station").agg(
    state=("State", "first"), district=("District", "first"),
    river=("River", "first"), basin=("Basin", "first"),
    lat=("Latitude", "first"), lon=("Longitude", "first"),
    datum=("RL_of_zeroGauge", "first")).reset_index()
thr = pd.read_csv(THRESHOLDS)[["station", "threshold"]]

registry = []
for _, r in meta.iterrows():
    t = thr[thr["station"] == r["Station"]]
    registry.append({
        "station_id": r["Station"],
        "state": r["state"], "district": r["district"],
        "river": None if pd.isna(r["river"]) else r["river"],
        "basin": r["basin"],
        "latitude": None if pd.isna(r["lat"]) else round(float(r["lat"]), 6),
        "longitude": None if pd.isna(r["lon"]) else round(float(r["lon"]), 6),
        "gauge_datum_m": round(float(r["datum"]), 3) if not pd.isna(r["datum"]) else 0.0,
        "label_threshold_m": round(float(t["threshold"].iat[0]), 3) if len(t) else None,
        "label_trained": bool(len(t)),
    })

OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(json.dumps({"source": "CWC Subernarekha telemetry 2021-2025",
                           "label_quantile": 0.98, "stations": registry}, indent=2), encoding="utf-8")
print(f"station_registry.json: {len(registry)} stations")
