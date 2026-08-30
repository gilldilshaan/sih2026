"""Fire-susceptibility intelligence (additive — fire rule engine untouched).

Serves the TRAINED fire-occurrence susceptibility model's per-zone curves
(see ml/train_fire.py + ml/FIRE_MODEL_REPORT.md). This is SEASONAL
intelligence — P(VIIRS vegetation-fire detection in the zone's cell today)
under climatological rainfall. It is NOT real-time fire detection: that
remains the job of satellite hotspots (FIRMS) and the node rule engine.

Everything is labeled so the dashboard/API can distinguish sources:
  FIRE_SUSCEPTIBILITY_MODEL  → this endpoint (trained ML, climatological)
  EDGE_RULE_ENGINE           → node-level real-time thresholds (frontend)
"""

from __future__ import annotations

import json
from datetime import date, timedelta
from pathlib import Path

from fastapi import APIRouter, HTTPException

router = APIRouter(prefix="/v1/fire", tags=["fire"])

_BASELINE_DAILY_RATE = 0.0389  # Jharkhand pilot bbox, 2021–2025 (see fire_metrics.json)


def _artifact_dir() -> Path:
    return Path(__file__).resolve().parents[1] / "artifacts"


def _load_curves() -> dict:
    v2 = _artifact_dir() / "fire_zone_susceptibility_v2.json"
    f = v2 if v2.exists() else _artifact_dir() / "fire_zone_susceptibility.json"
    if not f.exists():
        raise HTTPException(status_code=503, detail="fire susceptibility artifact not loaded")
    return json.loads(f.read_text(encoding="utf-8"))


def _band(p: float) -> str:
    # relative to the observed daily base rate (3.9%) — presentation bands,
    # not calibrated probabilities (same honesty policy as the flood bands)
    if p >= 4 * _BASELINE_DAILY_RATE:
        return "HIGH"
    if p >= 2 * _BASELINE_DAILY_RATE:
        return "ELEVATED"
    if p >= _BASELINE_DAILY_RATE:
        return "MODERATE"
    return "LOW"


@router.get("/susceptibility")
def fire_susceptibility(days: int = 7):
    if not 1 <= days <= 30:
        raise HTTPException(status_code=422, detail="days must be 1..30")
    data = _load_curves()
    today = date.today()
    zones = {}
    for name, z in data["zones"].items():
        series = []
        for i in range(days):
            d = today + timedelta(days=i)
            k = d.strftime("%m-%d")
            # leap-day fallback: Feb 29 → Feb 28's climatological value
            p = z["curve"].get(k) or z["curve"].get("02-28", 0.0)
            series.append({"date": d.isoformat(), "p_fire": p, "band": _band(float(p))})
        peak = max(series, key=lambda e: e["p_fire"])
        zones[name] = {
            "lat": z["lat"],
            "lng": z["lon"],
            "days": series,
            "peak": {"date": peak["date"], "p_fire": peak["p_fire"], "band": peak["band"]},
        }
    return {
        "engine": "FIRE_SUSCEPTIBILITY_MODEL",
        "model_version": data.get("version", "fire-susceptibility-v1.0"),
        "source": "trained on NASA FIRMS VIIRS vegetation-fire detections (2021–2024) + CWC gauge rainfall + NASA POWER weather/soil (v2)",
        "note": ("Seasonal occurrence susceptibility under climatological rainfall. "
                 "Not real-time fire detection — satellite hotspots (FIRMS) and the "
                 "node EDGE RULE ENGINE cover real-time."),
        "baseline_daily_rate": _BASELINE_DAILY_RATE,
        "days": days,
        "as_of": today.isoformat(),
        "zones": zones,
    }
