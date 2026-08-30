"""Meta-Intelligence Layer — additive API (v1/intelligence/*).

All endpoints are READ-ONLY over registry/config + caller-supplied live state;
none of the existing flood/fire/ingest contracts are modified.
"""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query

from app.meta_intelligence import core

router = APIRouter(prefix="/v1/intelligence", tags=["meta-intelligence"])


@router.post("/trust/{node_id}")
def trust_post(node_id: str, body: dict):
    """Sensor Trust Engine with a live snapshot.
    body: {readings: [{timestamp, water_level?, ...}] (old->new),
           node_meta?: {battery, signal, status},
           neighbor_snapshots?: [{node_id, kind, lat, lon, <channel>: value}],
           hazard_level?: "LOW|MEDIUM|HIGH|CRITICAL"}"""
    if core.node(node_id) is None:
        raise HTTPException(status_code=404, detail=f"unknown node {node_id}")
    return core.sensor_trust(node_id, body)


@router.get("/trust/{node_id}")
def trust_get(node_id: str):
    """Registry-default trust (no live window): structural health + neutral
    consistency/consensus. Real trust assessment requires the POST variant
    with a reading snapshot."""
    if core.node(node_id) is None:
        raise HTTPException(status_code=404, detail=f"unknown node {node_id}")
    return core.sensor_trust(node_id, {"readings": []})


@router.get("/network-response/{node_id}")
def network_response(node_id: str, hazard: str = "FLOOD", severity: str = "HIGH",
                     confidence: float = Query(0.7, ge=0, le=1),
                     trust: float = Query(0.8, ge=0, le=1)):
    """Adaptive Response Mesh — which related nodes should adapt, and to what level."""
    if core.node(node_id) is None:
        raise HTTPException(status_code=404, detail=f"unknown node {node_id}")
    return core.adaptive_response(node_id, hazard, severity, confidence, trust)


@router.get("/blind-spots")
def blind_spots():
    """Blind Spot Intelligence — coverage/risk gap analysis over the pilot bbox."""
    return core.blind_spots()


@router.get("/action-priorities")
def action_priorities(hazard: str = "FLOOD", severity: str = "HIGH",
                      probability: float = Query(0.6, ge=0, le=1),
                      trust: float = Query(0.85, ge=0, le=1)):
    """Consequence-aware action priority board (exposure inputs are
    OPERATOR-CONFIGURED DEMO values — see the response labeling)."""
    import json
    zones = json.loads((core.PKG_DIR / "network_registry.json").read_text())
    zlist = [z["zone"] for z in zones["zones"]]
    extra = ["Ranchi", "Dhanbad", "Bokaro", "Saraikela-Kharsawan", "Ghatsila (East Singhbhum)"]
    states = [{"zone": z, "hazard": hazard, "severity": severity,
               "probability": probability, "trust": trust}
              for z in zlist + [e for e in extra if e not in zlist]]
    return core.action_priorities(states)


@router.get("/summary")
def summary(severity: str = "HIGH", confidence: float = Query(0.7, ge=0, le=1),
            trust: float = Query(0.85, ge=0, le=1)):
    bs = core.blind_spots()
    mesh = core.adaptive_response("JH-FLD-001", "FLOOD", severity, confidence, trust)
    prio = action_priorities(hazard="FLOOD", severity=severity, probability=confidence, trust=trust)
    active = [a for a in mesh["affected_nodes"] if a["adaptation_level"] != "NORMAL"]
    return {
        "system_status": "OPERATIONAL",
        "active_hazards": [{"source": mesh["source_node"], "hazard": mesh["hazard"],
                            "severity": mesh["severity"], "confidence": mesh["confidence"]}],
        "trusted_alerts": 1 if trust >= 0.7 else 0,
        "degraded_sensors": 0,
        "adaptive_responses": len(active),
        "intelligence_blind_spots": len(bs["top_candidates"]),
        "highest_action_priorities": prio["priorities"][:3],
        "labeling": {
            "hazard_detection": "ML (flood, fire-susceptibility) + rule engines",
            "sensor_trust": "RULE-BASED TRUST ANALYSIS",
            "adaptive_mesh": "RULE-BASED GRAPH ADAPTATION",
            "blind_spots": "RULE-BASED COVERAGE ANALYSIS",
            "action_priority": "EXPLAINABLE PRIORITIZATION",
        },
    }
