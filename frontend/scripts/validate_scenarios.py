"""Validate demo-scenario hydrographs against the REAL trained model.

Mirrors frontend/src/lib/demo/scenarios.ts exactly (same station, anchors,
interpolation). Every scenario payload is POSTed to the live backend and must
come back with the expected risk band — proving the demo drives real ML
inference, not hardcoded labels.

Scenario grounding (all numbers from trained artifacts / raw CWC data):
  station  = Jamshedpur (CWC gauge 22.8156 N, 86.2161 E)
  datum    = 111.0 m            backend/app/station_registry.json
  theta    = 5.54 m stage       ml/artifacts/station_thresholds.csv (train P98)
  observed stage range 0–17.6 m (2021–2025 hourly training dataset)

Run:  python scripts/validate_scenarios.py   (backend on 127.0.0.1:8001)
"""

from __future__ import annotations

import json
import math
import urllib.request
from datetime import datetime, timedelta, timezone

STATION = "Jamshedpur"
DATUM = 111.0
HOURS = 168  # one full week of hourly telemetry — every model feature real

# (hour_from_start, value) anchors — piecewise-linear rising limb of a
# monsoon hydrograph + a rainfall burst. Stages are metres above gauge zero.
SCENARIOS: dict[str, dict] = {
    "normal": {
        "stage": [(0, 4.50), (60, 4.42), (120, 4.32), (167, 4.26)],
        "rain": [(0, 0.0), (40, 0.0), (41, 0.8), (42, 0.0), (110, 0.0),
                 (111, 1.2), (112, 0.0), (167, 0.0)],
        "expect": "LOW",
    },
    "watch": {
        "stage": [(0, 4.40), (96, 4.45), (140, 4.70), (167, 5.55)],
        "rain": [(0, 0.0), (130, 0.0), (140, 4.0), (150, 12.0), (158, 16.0),
                 (163, 12.0), (167, 9.0)],
        "expect": "MEDIUM",
    },
    "high_risk": {
        "stage": [(0, 4.50), (120, 4.60), (144, 4.85), (160, 5.60), (167, 6.50)],
        "rain": [(0, 0.0), (126, 0.0), (138, 8.0), (150, 20.0), (158, 30.0),
                 (163, 26.0), (167, 22.0)],
        "expect": "HIGH",
    },
    "critical": {
        "stage": [(0, 4.55), (120, 4.65), (144, 5.00), (158, 5.95),
                  (163, 6.65), (167, 7.15)],
        "rain": [(0, 0.0), (120, 0.0), (132, 10.0), (144, 24.0), (154, 32.0),
                 (160, 26.0), (167, 22.0)],
        "expect": "CRITICAL",
    },
}


def interp(anchors: list[tuple[float, float]], t: float) -> float:
    """Piecewise-linear interpolation, identical to the TS implementation."""
    if t <= anchors[0][0]:
        return anchors[0][1]
    if t >= anchors[-1][0]:
        return anchors[-1][1]
    for (t0, v0), (t1, v1) in zip(anchors, anchors[1:]):
        if t0 <= t <= t1:
            if t1 == t0:
                return v1
            return v0 + (v1 - v0) * (t - t0) / (t1 - t0)
    return anchors[-1][1]


def build_series(key: str) -> list[dict]:
    cfg = SCENARIOS[key]
    end = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    readings = []
    for i in range(HOURS):
        t = end - timedelta(hours=HOURS - 1 - i)
        stage = interp(cfg["stage"], float(i)) + 0.02 * math.sin(2 * math.pi * i / 13.0 + 1.0)
        rain = max(0.0, interp(cfg["rain"], float(i)))
        readings.append({
            "timestamp": t.isoformat().replace("+00:00", "Z"),
            "water_level": round(DATUM + stage, 2),
            "rainfall": round(rain, 1),
        })
    return readings


def predict(payload: dict) -> dict:
    req = urllib.request.Request(
        "http://127.0.0.1:8001/predict",
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read())


def main() -> int:
    failures = 0
    for key, cfg in SCENARIOS.items():
        series = build_series(key)
        last = series[-1]
        payload = {
            "station_id": STATION,
            "timestamp": last["timestamp"],
            "water_level": last["water_level"],
            "rainfall": last["rainfall"],
            "readings": series,
        }
        out = predict(payload)
        level, score = out["risk_level"], out["risk_score"]
        ok = level == cfg["expect"]
        failures += 0 if ok else 1
        status = "PASS" if ok else f"FAIL (expected {cfg['expect']})"
        print(f"{key:<10} level={level:<9} score={score:.4f} known={out['station_known']} "
              f"wl={last['water_level']:>7} rain={last['rainfall']:>5} -> {status}")
    print("SCENARIO VALIDATION:", "PASS" if failures == 0 else f"{failures} FAILURES")
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
