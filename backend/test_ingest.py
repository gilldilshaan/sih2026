"""Live tests for the ESP32 telemetry ingestion contract (additive).

Run with the service up on 127.0.0.1:8001 — same pattern as test_service.py.
"""

from __future__ import annotations

import json
import urllib.request

BASE = "http://127.0.0.1:8001"

PASS = 0
FAIL = 0


def post(path: str, body: dict) -> tuple[int, dict]:
    req = urllib.request.Request(
        BASE + path,
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            return resp.status, json.loads(resp.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")


def get(path: str) -> tuple[int, dict]:
    try:
        with urllib.request.urlopen(BASE + path, timeout=20) as resp:
            return resp.status, json.loads(resp.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")


def check(name: str, ok: bool, detail: str = "") -> None:
    global PASS, FAIL
    if ok:
        PASS += 1
        print(f"  PASS  {name}")
    else:
        FAIL += 1
        print(f"  FAIL  {name}  {detail}")


def _critical_window() -> list[dict]:
    """168 h buffered history mirroring the validated CRITICAL scenario
    (frontend/scripts/validate_scenarios.py) — a real node transmits its
    local buffer with the alert frame."""
    import math
    from datetime import datetime, timedelta, timezone

    stage_anchors = [(0, 4.55), (120, 4.65), (144, 5.0), (158, 5.95), (163, 6.65), (167, 7.15)]
    rain_anchors = [(0, 0.0), (120, 0.0), (132, 10.0), (144, 24.0), (154, 32.0), (160, 26.0), (167, 22.0)]

    def interp(anchors, t):
        if t <= anchors[0][0]:
            return anchors[0][1]
        if t >= anchors[-1][0]:
            return anchors[-1][1]
        for (t0, v0), (t1, v1) in zip(anchors, anchors[1:]):
            if t0 <= t <= t1:
                return v0 + (v1 - v0) * (t - t0) / (t1 - t0)
        return anchors[-1][1]

    end = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    out = []
    for i in range(167):
        t = end - timedelta(hours=167 - i)
        stage = interp(stage_anchors, float(i)) + 0.02 * math.sin(2 * math.pi * i / 13.0 + 1.0)
        rain = max(0.0, interp(rain_anchors, float(i)))
        out.append({
            "timestamp": t.isoformat().replace("+00:00", "Z"),
            "water_level": round(111.0 + stage, 2),
            "rainfall": round(rain, 1),
        })
    return out


def main() -> int:
    print("== ESP32 ingest contract tests ==")

    # 1. Full multi-hazard frame from the pilot flood node → real ML route
    code, body = post("/v1/ingest/telemetry", {
        "node_id": "JH-FLD-001",
        "timestamp": "2026-08-29T06:00:00Z",
        "location": {"lat": 22.8156, "lng": 86.2161},
        "sensors": {"water_level": 115.42, "rainfall": 0.4, "temperature": 28.1, "humidity": 71},
    })
    check("valid pilot frame → 200", code == 200, f"got {code}: {body}")
    flood = body.get("routes", {}).get("flood", {})
    check("flood route scored by AI model", flood.get("scored") is True and flood.get("engine") == "AI_MODEL_ACTIVE", str(flood.get("detail")))
    pred = flood.get("prediction") or {}
    check("flood prediction has contract fields",
          all(k in pred for k in ("risk_score", "risk_level", "model_version", "station_known")),
          str(sorted(pred.keys())))
    check("pilot node maps to trained station (Jamshedpur)",
          pred.get("station_id") == "Jamshedpur" and pred.get("station_known") is True,
          f"station={pred.get('station_id')} known={pred.get('station_known')}")
    fire = body["routes"]["fire"]
    check("fire rule engine scores LOW from temp/RH only",
          fire["scored"] is True and fire.get("severity") == "LOW", str(fire))
    check("landslide route LOW (no saturation)",
          body["routes"]["landslide"]["scored"] is True
          and body["routes"]["landslide"].get("severity") == "LOW",
          str(body["routes"]["landslide"]))

    # 2. Unknown flood node → still scored, flagged indicative
    code, body = post("/v1/ingest/telemetry", {
        "node_id": "JH-FLD-002",
        "sensors": {"water_level": 114.94, "rainfall": 0.0},
    })
    check("unmapped flood node → 200", code == 200, f"got {code}")
    pred = body["routes"]["flood"].get("prediction", {})
    check("unmapped node scored with dataset-median threshold (indicative)",
          pred.get("station_known") is False and pred.get("station_id") == "JH-FLD-002",
          str(pred.get("station_id")))

    # 3. Critical flood signature with the node's buffered window → CRITICAL
    code, body = post("/v1/ingest/telemetry", {
        "node_id": "JH-FLD-001",
        "sensors": {"water_level": 118.15, "rainfall": 22.0},
        "recent": _critical_window(),
    })
    flood = body["routes"]["flood"]
    check("critical stage + rising window routes to CRITICAL band",
          code == 200 and flood.get("severity") == "CRITICAL",
          f"severity={flood.get('severity')}")

    # 4. Fire-weather frame from the forest node → rule engine HIGH
    code, body = post("/v1/ingest/telemetry", {
        "node_id": "JH-FIRE-001",
        "sensors": {"temperature": 39.2, "humidity": 27.0, "smoke": 88},
    })
    fire = body["routes"]["fire"]
    check("fire weather routes to rule engine", fire.get("engine") == "EDGE_RULE_ENGINE" and fire.get("scored") is True, str(fire))
    check("fire severity HIGH for dry/hot frame", fire.get("severity") == "HIGH", str(fire.get("severity")))
    check("flood not scored without flood sensors", body["routes"]["flood"]["scored"] is False)

    # 5. Industrial + air frames
    code, body = post("/v1/ingest/telemetry", {
        "node_id": "JH-IND-001",
        "sensors": {"smoke": 410, "gas": 2.0},
    })
    ind = body["routes"]["industrial"]
    check("industrial anomaly HIGH at 410 ppm", ind.get("severity") == "HIGH", str(ind))
    code, body = post("/v1/ingest/telemetry", {
        "node_id": "JH-AIR-001",
        "sensors": {"pm25": 132.0, "humidity": 55},
    })
    air = body["routes"]["air_quality"]
    check("air route HIGH at PM2.5 132", air.get("severity") == "HIGH", str(air))

    # 6. Landslide trigger frame
    code, body = post("/v1/ingest/telemetry", {
        "node_id": "JH-LSL-001",
        "sensors": {"soil_moisture": 52.0, "rainfall": 18.0},
    })
    lsl = body["routes"]["landslide"]
    check("landslide CRITICAL on saturation+rain", lsl.get("severity") == "CRITICAL", str(lsl))

    # 7. Empty sensor frame → 400
    code, body = post("/v1/ingest/telemetry", {"node_id": "JH-FLD-001", "sensors": {}})
    check("empty sensors → 400", code == 400, f"got {code}")

    # 8. NaN sensor value → 422
    code, body = post("/v1/ingest/telemetry", {
        "node_id": "JH-FLD-001",
        "sensors": {"water_level": float("nan")},
    })
    check("NaN water_level rejected → 422", code == 422, f"got {code}")

    # 9. Missing node_id → 422
    code, body = post("/v1/ingest/telemetry", {"sensors": {"rainfall": 1.0}})
    check("missing node_id → 422", code == 422, f"got {code}")

    # 10. In-memory telemetry ledger reflects ONLY frames actually accepted
    code, state = get("/v1/ingest/telemetry/state")
    check("ledger state → 200", code == 200, f"got {code}")
    check("ledger is explicitly non-durable",
          "in-memory" in state.get("note", "").lower(), str(state.get("note")))
    total = state.get("total_frames_received")
    check("total frames counted (7 valid frames so far)",
          total == 7, f"total={total}")
    nodes = state.get("nodes", {})
    jams = nodes.get("JH-FLD-001")
    check("JH-FLD-001 ledger has 2 accepted frames",
          jams is not None and jams.get("frames") == 2, str(jams and jams.get("frames")))
    check("JH-FLD-001 last flood severity recorded",
          jams is not None and jams.get("last_severity", {}).get("flood") == "CRITICAL",
          str(jams and jams.get("last_severity")))
    check("JH-FLD-001 last flood risk score recorded",
          jams is not None and isinstance(jams.get("last_flood_risk_score"), (int, float)),
          str(jams and jams.get("last_flood_risk_score")))
    fire = nodes.get("JH-FIRE-001")
    check("JH-FIRE-001 fire severity HIGH recorded",
          fire is not None and fire.get("last_severity", {}).get("fire") == "HIGH",
          str(fire and fire.get("last_severity")))
    check("rejected/empty frames NOT recorded (9 nodes never listed)",
          all(nid not in nodes for nid in ("", "unknown-node")),
          str(sorted(nodes.keys())))

    print(f"\n{PASS} passed, {FAIL} failed")
    print("INGEST TESTS:", "PASSED" if FAIL == 0 else "FAILED")
    return 1 if FAIL else 0


if __name__ == "__main__":
    raise SystemExit(main())
