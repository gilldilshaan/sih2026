"""End-to-end tests against the RUNNING inference service.

Start the service first (from backend/):
    .venv/Scripts/python -m uvicorn app.main:app --host 127.0.0.1 --port 8001
then:
    .venv/Scripts/python test_service.py
"""

from __future__ import annotations

import sys

import httpx

BASE = "http://127.0.0.1:8001"
PASSED: list[str] = []
FAILED: list[str] = []


def check(name: str, condition: bool, detail: str = "") -> None:
    if condition:
        PASSED.append(name)
        print(f"  PASS  {name}" + (f" — {detail}" if detail else ""))
    else:
        FAILED.append(name)
        print(f"  FAIL  {name} — {detail}")


def main() -> int:
    client = httpx.Client(base_url=BASE, timeout=30)

    # 1. Health endpoint
    r = client.get("/health")
    body = r.json()
    check("GET /health returns 200", r.status_code == 200)
    check("health: model loaded", body.get("model_loaded") is True)
    check("health: inference ready", body.get("inference_ready") is True)
    check("health: model version present", bool(body.get("model_version")))
    print(f"        health: {body}")

    # 2. Realistic prediction — known station with a monsoon rising-stage window
    from datetime import datetime, timedelta, timezone

    end_time = datetime(2025, 8, 29, 14, 0, tzinfo=timezone.utc)
    readings = []
    stage, rain = 1.0, 0.0
    for hours_ago in range(30, 0, -1):
        t = end_time - timedelta(hours=hours_ago)
        stage += 0.15 if 6 <= t.hour < 12 else 0.05
        rain = 12.0 if 6 <= t.hour < 12 else 1.0
        readings.append({"timestamp": t.strftime("%Y-%m-%dT%H:%M:%SZ"),
                         "water_level": round(stage, 3), "rainfall": rain})
    payload = {
        "station_id": "Adityapur",
        "timestamp": end_time.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "readings": readings,
        "water_level": round(stage + 0.2, 3),
        "rainfall": 18.5,
        "temperature": 29.4,
        "humidity": 78,
    }
    r = client.post("/predict", json=payload)
    body = r.json()
    check("POST /predict (realistic window) returns 200", r.status_code == 200, str(body)[:160])
    for key in ("station_id", "prediction", "risk_level", "risk_score",
                "probabilities", "threshold_used", "timestamp", "model_version"):
        check(f"response has `{key}`", key in body)
    check("risk_score in [0, 1]", isinstance(body.get("risk_score"), (int, float))
          and 0.0 <= body["risk_score"] <= 1.0)
    check("station recognized as trained", body.get("station_known") is True)
    check("prediction consistent with threshold",
          (body["prediction"] == "HIGH_WATER_EVENT") == (body["risk_score"] >= body["threshold_used"]))
    print(f"        predict: {body}")

    # 3. Minimal single-reading request (cold start → imputation path)
    r = client.post("/predict", json={
        "station_id": "Adityapur",
        "water_level": 4.2,
        "rainfall": 8.0,
    })
    body = r.json()
    check("POST /predict (single reading) returns 200", r.status_code == 200)
    check("cold start flags imputed features", len(body.get("features_imputed", [])) > 0)
    print(f"        cold-start: risk={body.get('risk_score')} level={body.get('risk_level')} "
          f"imputed={len(body.get('features_imputed', []))} features")

    # 4. Unknown station is flagged, not rejected
    r = client.post("/predict", json={"station_id": "UNKNOWN-STATION", "water_level": 3.0})
    body = r.json()
    check("unknown station still scores (flagged)", r.status_code == 200 and body.get("station_known") is False)

    # 5. Invalid input → 422 structured error
    r = client.post("/predict", json={"station_id": "", "water_level": 3.0})
    check("empty station_id → 422", r.status_code == 422)
    r = client.post("/predict", json={"station_id": "X", "rainfall": -5})
    check("negative rainfall → 422", r.status_code == 422)
    r = client.post("/predict", json={"station_id": "X", "water_level": "not-a-number"})
    check("non-numeric water_level → 422", r.status_code == 422)
    r = client.post("/predict", json={})
    check("missing station_id → 422", r.status_code == 422)

    # 6. No telemetry at all → clear 400
    r = client.post("/predict", json={"station_id": "Adityapur"})
    check("no telemetry → 400 with message", r.status_code == 400 and "readings" in r.text)

    # 7. Unknown route → 404
    check("GET /nope → 404", client.get("/nope").status_code == 404)

    print(f"\n{len(PASSED)} passed, {len(FAILED)} failed")
    if FAILED:
        print("FAILED:", FAILED)
        return 1
    print("ALL SERVICE TESTS PASSED")
    return 0


if __name__ == "__main__":
    sys.exit(main())
