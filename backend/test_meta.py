"""Live tests for the Meta-Intelligence Layer (additive endpoints)."""

from __future__ import annotations

import json
import urllib.request

BASE = "http://127.0.0.1:8001"
PASS = 0
FAIL = 0


def req(method: str, path: str, body: dict | None = None):
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(BASE + path, data=data, method=method,
                               headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(r, timeout=20) as resp:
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


def main() -> int:
    print("== meta-intelligence tests ==")

    def iso(mins_ago: int) -> str:
        import datetime
        return (datetime.datetime.now(datetime.timezone.utc)
                - datetime.timedelta(minutes=mins_ago)).isoformat()

    # ── TRUST ──
    code, b = req("POST", "/v1/intelligence/trust/JH-FLD-001", {
        "readings": [{"timestamp": iso(m), "water_level": 4.3 + 0.01 * (i % 3)}
                     for i, m in enumerate(range(165, 0, -15))],
        "hazard_level": "HIGH",
    })
    check("normal sensor → HIGH/GOOD trust", code == 200 and b["trust_score"] >= 70,
          f"{code} {b.get('trust_score')}")
    check("trust components present", len(b.get("components", {})) == 5)
    check("labeled rule-based", "RULE-BASED" in b.get("labeling", ""))

    code, b = req("POST", "/v1/intelligence/trust/JH-FLD-001", {
        "readings": [{"timestamp": iso(200), "water_level": 4.3}],
        "hazard_level": "CRITICAL",
    })
    check("stale data + high hazard → REQUIRES VERIFICATION",
          code == 200 and b["hazard_qualifier"] == "HAZARD REQUIRES VERIFICATION (high hazard, low-trust data)",
          str(b.get("hazard_qualifier")))
    check("stale freshness low", b["components"]["data_freshness"] <= 20)

    code, b = req("POST", "/v1/intelligence/trust/JH-FLD-001", {
        "readings": [{"timestamp": iso(15 * i) for i in [0]} ][0:0] or
                    [{"timestamp": iso(15 * (11 - i)), "water_level": v}
                     for i, v in enumerate([4.3, 4.31, 4.3, 4.32, 4.3, 4.31,
                                            4.3, 4.32, 4.31, 15.8])],
        "hazard_level": "CRITICAL",
    })
    check("impossible jump flagged as anomaly", code == 200 and
          any("ANOMALY" in e for e in b["explanation"]), str(b["explanation"]))
    check("anomaly reduces consistency", b["components"]["temporal_consistency"] < 50,
          str(b["components"]))

    code, b = req("POST", "/v1/intelligence/trust/JH-FLD-001", {
        "readings": [{"timestamp": iso(10), "water_level": 5.4},
                     {"timestamp": iso(25), "water_level": 4.3}],
        "neighbor_snapshots": [
            {"node_id": "JH-FLD-002", "kind": "flood", "lat": 22.803, "lon": 86.203,
             "water_level": 4.0},
        ],
        "hazard_level": "CRITICAL",
    })
    check("neighbor disagreement degrades consensus",
          code == 200 and b["components"]["network_consensus"] < 100,
          str(b["components"]))
    check("disagreement flagged for verification not suppression",
          b["hazard_qualifier"] is not None and "VERIFICATION" in b["hazard_qualifier"],
          str(b["hazard_qualifier"]))

    code, b = req("GET", "/v1/intelligence/trust/NOPE-99")
    check("unknown node → 404", code == 404)

    # ── MESH ──
    code, b = req("GET", "/v1/intelligence/network-response/JH-FLD-001"
                         "?hazard=FLOOD&severity=CRITICAL&confidence=0.9&trust=0.9")
    check("critical source activates mesh", code == 200 and b["network_response_active"] is True)
    lvl = {a["node_id"]: a["adaptation_level"] for a in b["affected_nodes"]}
    check("corridor partner at PRIORITY_WATCH+",
          lvl.get("JH-FLD-002") in ("PRIORITY_WATCH", "CRITICAL_RESPONSE"), str(lvl))
    check("all relations labeled",
          all("labeled_demo_relation" in a for a in b["affected_nodes"]))
    check("offline/normal nodes listed separately", "unaffected_nodes" in b)

    code, b = req("GET", "/v1/intelligence/network-response/JH-FLD-001"
                         "?hazard=FLOOD&severity=LOW&confidence=0.3&trust=0.5")
    check("low severity → no aggressive propagation",
          code == 200 and b["network_response_active"] is False)

    # ── BLIND SPOTS ──
    code, b = req("GET", "/v1/intelligence/blind-spots")
    check("blind spots → 200 with candidates", code == 200 and len(b["top_candidates"]) == 12)
    s = b["stats"]
    check("score = exposure × (1−coverage) ordering holds",
          all(a["blind_spot_score"] >= c["blind_spot_score"]
              for a, c in zip(b["top_candidates"], b["top_candidates"][1:])))
    check("fire exposure labeled as ML", "MODEL PREDICTION" in b["exposure_sources"]["fire"]
          or "ML" in b["exposure_sources"]["fire"])
    check("flood proximity labeled proxy", "proxy" in b["exposure_sources"]["flood"])
    check("recommendations labeled analytical",
          all("Analytical deployment recommendation" in c["recommendation"]
              for c in b["top_candidates"]))

    # ── CONSEQUENCE ──
    code, b = req("GET", "/v1/intelligence/action-priorities"
                         "?hazard=FLOOD&severity=HIGH&probability=0.6&trust=0.9")
    check("priority board → ranked list", code == 200 and len(b["priorities"]) >= 8)
    pr = b["priorities"]
    check("ranked descending", all(a["action_priority"] >= c["action_priority"]
                                   for a, c in zip(pr, pr[1:])))
    jam = next(p for p in pr if p["zone"] == "Jamshedpur Industrial Belt")
    dalma = next(p for p in pr if p["zone"] == "Dalma Hills")
    check("high-exposure zone outranks low-exposure zone at same hazard",
          jam["action_priority"] > dalma["action_priority"],
          f"{jam['action_priority']} vs {dalma['action_priority']}")
    check("severity separate from priority", "distinction" in b and "exposure_inputs" in jam)
    check("exposure inputs labeled DEMO", "OPERATOR-CONFIGURED" in jam["exposure_inputs"]["labeling"])

    # ── SUMMARY ──
    code, b = req("GET", "/v1/intelligence/summary")
    check("summary → 200 with all keys", code == 200 and all(
        k in b for k in ("system_status", "active_hazards", "adaptive_responses",
                         "intelligence_blind_spots", "highest_action_priorities",
                         "labeling")))

    # ── regression: flood/fire/ingest unaffected ──
    code, _ = req("GET", "/health")
    check("flood /health unaffected", code == 200)
    code, _ = req("GET", "/v1/fire/susceptibility?days=1")
    check("fire endpoint unaffected", code == 200)

    print(f"\n{PASS} passed, {FAIL} failed")
    print("META-INTELLIGENCE TESTS:", "PASSED" if FAIL == 0 else "FAILED")
    return 1 if FAIL else 0


if __name__ == "__main__":
    raise SystemExit(main())
