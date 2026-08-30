"""Live tests for the fire-susceptibility endpoint (additive engine).

Run with the service up on 127.0.0.1:8001.
"""

from __future__ import annotations

import json
import urllib.request


def get(path: str) -> tuple[int, dict]:
    try:
        with urllib.request.urlopen("http://127.0.0.1:8001" + path, timeout=15) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")


PASS = 0
FAIL = 0


def check(name: str, ok: bool, detail: str = "") -> None:
    global PASS, FAIL
    if ok:
        PASS += 1
        print(f"  PASS  {name}")
    else:
        FAIL += 1
        print(f"  FAIL  {name}  {detail}")


def main() -> int:
    print("== fire susceptibility endpoint tests ==")
    code, body = get("/v1/fire/susceptibility")
    check("GET /v1/fire/susceptibility → 200", code == 200, f"got {code}: {str(body)[:120]}")
    check("engine labeled FIRE_SUSCEPTIBILITY_MODEL", body.get("engine") == "FIRE_SUSCEPTIBILITY_MODEL")
    check("baseline daily rate present (~3.9%)", abs(body.get("baseline_daily_rate", 0) - 0.0389) < 1e-6,
          str(body.get("baseline_daily_rate")))
    zones = body.get("zones", {})
    check("pilot zones present", "Dalma Hills (East Singhbhum)" in zones and "Ranchi" in zones,
          str(list(zones))[:120])
    z = zones.get("Dalma Hills (East Singhbhum)", {})
    days = z.get("days", [])
    check("7-day series per zone", len(days) == 7, str(len(days)))
    check("probabilities in [0,1]", all(0.0 <= d["p_fire"] <= 1.0 for d in days))
    check("bands assigned", all(d["band"] in ("LOW", "MODERATE", "ELEVATED", "HIGH") for d in days))
    check("peak block present", "peak" in z and z["peak"]["p_fire"] >= days[0]["p_fire"] - 1e-9)
    march = max(days, key=lambda d: d["date"][5:7] == "03") if any(d["date"][5:7] == "03" for d in days) else None
    # March should be far above the January baseline in Jharkhand if the window includes it
    if march:
        check("seasonal signal visible (March >> baseline)", march["p_fire"] > 0.10, str(march))
    check("honesty note served", "Not real-time" in body.get("note", "") or "not real-time" in body.get("note", ""))

    code, body = get("/v1/fire/susceptibility?days=45")
    check("days>30 → 422", code == 422, f"got {code}")
    code, body = get("/v1/fire/susceptibility?days=0")
    check("days=0 → 422", code == 422, f"got {code}")

    # flood + ingest must be unaffected
    code, _ = get("/health")
    check("flood /health unaffected", code == 200)

    print(f"\n{PASS} passed, {FAIL} failed")
    print("FIRE TESTS:", "PASSED" if FAIL == 0 else "FAILED")
    return 1 if FAIL else 0


if __name__ == "__main__":
    raise SystemExit(main())
