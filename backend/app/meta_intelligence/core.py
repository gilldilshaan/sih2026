"""Meta-Intelligence Layer — deterministic, explainable system-level analysis.

Four modules (RULE-BASED / GEOMETRIC analysis — no trained models here; the
trained models are flood v2 and fire-susceptibility v2, consumed as inputs):

  1. Sensor Trust Engine      — is this measurement trustworthy?
  2. Adaptive Response Mesh   — which related nodes should adapt, and how?
  3. Blind Spot Intelligence  — where can the network not observe risk?
  4. Consequence-Aware Risk   — where should authorities act first?

All weights/thresholds live in meta_intelligence_config.json (configurable,
never hidden in code). Data provenance is labeled on every response:
REAL / MODEL PREDICTION / RULE-BASED ANALYSIS / OPERATOR-CONFIGURED (DEMO).
"""

from __future__ import annotations

import json
import math
from datetime import datetime, timezone
from functools import lru_cache
from pathlib import Path
from typing import Any, Optional

import numpy as np
import pandas as pd

PKG_DIR = Path(__file__).resolve().parent


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


@lru_cache(maxsize=1)
def config() -> dict:
    return json.loads((PKG_DIR / "meta_intelligence_config.json").read_text(encoding="utf-8"))


@lru_cache(maxsize=1)
def registry() -> dict:
    return json.loads((PKG_DIR / "network_registry.json").read_text(encoding="utf-8"))


def node(node_id: str) -> Optional[dict]:
    return next((n for n in registry()["nodes"] if n["node_id"] == node_id), None)


def relations_for(node_id: str) -> list[dict]:
    reg = registry()
    by_id = {n["node_id"]: n for n in reg["nodes"]}
    out = []
    for rel in reg["relationships"]:
        if rel["source_node"] == node_id:
            other = rel["target_node"]
        elif rel["target_node"] == node_id:
            other = rel["source_node"]
        else:
            continue
        n = by_id.get(other)
        if not n:
            continue
        d = haversine_km(node_by(node_id)["lat"], node_by(node_id)["lon"], n["lat"], n["lon"])
        out.append({
            "node": n,
            "relationship_type": rel["relationship_type"],
            "distance_km": round(d, 2),
            "confidence": rel.get("confidence", 0.8),
            "labeled": rel["relationship_type"] in ("configured_demo_corridor",),
        })
    return out


def node_by(node_id: str) -> dict:
    n = node(node_id)
    if n is None:
        raise KeyError(node_id)
    return n


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# ── Module 2: Sensor Trust Engine ───────────────────────────────────────────

def primary_value(reading: dict, kind: str) -> Optional[float]:
    chan = {
        "flood": "water_level", "fire": "temperature", "air_quality": "air_quality",
        "industrial": "smoke_level", "landslide": "soil_moisture",
    }.get(kind, "water_level")
    v = reading.get(chan)
    return float(v) if isinstance(v, (int, float)) and v == v else None


def sensor_trust(node_id: str, snapshot: dict) -> dict:
    """snapshot: {readings:[{timestamp, water_level?...}] (old→new),
                  node_meta:{battery,signal,status}?, hazard_level?: str}"""
    cfg = config()["sensor_trust"]
    n = node_by(node_id)
    kind = n["kind"]
    readings = snapshot.get("readings") or []
    explanations: list[str] = []

    values = [v for r in readings if (v := primary_value(r, kind)) is not None]
    last_ts = readings[-1]["timestamp"] if readings else None

    # ── data freshness ──
    fr_cfg = cfg["freshness_minutes"].get(kind, cfg["freshness_minutes"]["default"])
    fresh_score = 50.0
    age_min = None
    if last_ts:
        ts = pd.to_datetime(last_ts)
        if ts.tzinfo is None:
            ts = ts.tz_localize("UTC")
        age_min = (datetime.now(timezone.utc) - ts).total_seconds() / 60
        if age_min <= fr_cfg["fresh"]:
            fresh_score = 100.0
            explanations.append(f"Data fresh ({age_min:.0f} min old)")
        elif age_min <= fr_cfg["stale"]:
            fresh_score = 65.0
            explanations.append(f"Data aging ({age_min:.0f} min old)")
        else:
            fresh_score = 20.0
            explanations.append(f"Data STALE ({age_min:.0f} min old)")
    else:
        explanations.append("No readings supplied — freshness unverifiable")

    # ── sensor health (demo metadata until real hardware) ──
    meta = snapshot.get("node_meta") or {}
    battery = meta.get("battery", n.get("battery", 80))
    signal = meta.get("signal", n.get("signal", -70))
    status = (meta.get("status") or n.get("status", "online")).lower()
    h = 0.5 * (float(battery) / 100.0) + 0.3 * (min(100.0, max(0.0, (signal + 100) * 2)) / 100.0) \
        + 0.2 * (1.0 if status == "online" else 0.0)
    health = round(h * 100, 1)
    explanations.append("Node health from battery/signal/status (DEMO metadata)")

    # ── temporal consistency + anomaly (robust z vs own window) ──
    if len(values) >= 4:
        arr = np.array(values, dtype=float)
        med = float(np.median(arr[:-1])) if len(arr) > 1 else float(arr[-1])
        mad = float(np.median(np.abs(arr[:-1] - med))) if len(arr) > 1 else 0.0
        sigma = 1.4826 * mad
        z = abs(arr[-1] - med) / (sigma + 1e-9)
        # consistency: full trust within z_full, decaying to 0 at z_alarm+9
        zf, za = cfg["z_full_trust"], cfg["z_alarm"]
        if z <= zf:
            consistency = 100.0
            explanations.append("Reading consistent with recent distribution")
        else:
            consistency = round(max(0.0, 100.0 * (1 - (z - zf) / max(za + 9 - zf, 1e-9))), 1)
            if z >= za:
                explanations.append(f"POSSIBLE SENSOR ANOMALY — value {arr[-1]:.2f} is "
                                    f"{z:.1f} robust sigmas from the recent median")
            else:
                explanations.append("Reading mildly unusual vs recent trend")
        # rate-of-change limit (hazard-specific)
        lim = cfg["rate_limits_per_15min"].get(kind, cfg["rate_limits_per_15min"]["default"])
        if lim is not None and len(values) >= 2:
            step = abs(values[-1] - values[-2])
            if step > lim:
                consistency = round(min(consistency, 30.0), 1)
                explanations.append(f"Rate of change {step:.2f}/15min exceeds limit {lim}")
        normalcy = round(max(0.0, 100.0 - min(100.0, z * 10.0)), 1)
    else:
        consistency, normalcy = 50.0, 50.0
        explanations.append("Insufficient window for consistency analysis")

    # ── network consensus (same-kind neighbors; never suppresses alerts) ──
    neighbors = snapshot.get("neighbor_snapshots") or []
    comparable = [x for x in neighbors if x.get("kind") == kind
                  and primary_value(x, kind) is not None]
    radius = cfg["consensus_radius_km"]
    within = [x for x in comparable
              if haversine_km(n["lat"], n["lon"], x["lat"], x["lon"]) <= radius]
    if values and within:
        my = values[-1]
        their = [primary_value(x, kind) for x in within]
        nmed = float(np.median(their))
        nsig = 1.4826 * float(np.median(np.abs(np.array(their) - nmed))) + 1e-9
        dz = abs(my - nmed) / nsig
        if dz <= 2.0:
            consensus = 100.0
            explanations.append("Comparable nearby sensors agree")
        else:
            consensus = max(cfg["consensus_floor"], round(100 - dz * 12, 1))
            explanations.append(
                f"Network consensus DEGRADED — reading differs {dz:.1f} sigmas from "
                f"{len(within)} comparable neighbor(s). Localized hazards can differ; "
                "flagged for verification, not suppressed.")
    else:
        consensus = float(cfg["consensus_neutral_no_neighbors"])
        explanations.append("No comparable neighbors in range — consensus neutral")

    w = cfg["weights"]
    trust = round(
        w["sensor_health"] * health
        + w["temporal_consistency"] * consistency
        + w["network_consensus"] * consensus
        + w["data_freshness"] * fresh_score
        + w["anomaly_normalcy"] * normalcy, 1)
    b = cfg["bands"]
    level = "HIGH" if trust >= b["high"] else "GOOD" if trust >= b["good"] else \
        "DEGRADED" if trust >= b["degraded"] else "LOW / VERIFY"

    hazard_level = (snapshot.get("hazard_level") or "").upper()
    qualifier = None
    if hazard_level in ("HIGH", "CRITICAL"):
        qualifier = ("CONFIDENT ALERT" if trust >= b["good"]
                     else "HAZARD REQUIRES VERIFICATION (high hazard, low-trust data)")

    return {
        "node_id": node_id,
        "trust_score": trust,
        "trust_level": level,
        "components": {
            "sensor_health": health,
            "temporal_consistency": consistency,
            "network_consensus": consensus,
            "data_freshness": fresh_score,
            "anomaly_normalcy": normalcy,
        },
        "explanation": explanations,
        "hazard_qualifier": qualifier,
        "labeling": "RULE-BASED TRUST ANALYSIS (no trained model)",
        "channel": {"flood": "water_level", "fire": "temperature",
                    "air_quality": "air_quality", "industrial": "smoke_level",
                    "landslide": "soil_moisture"}[kind],
    }



# ── Module 1: Adaptive Response Mesh ────────────────────────────────────────

def adaptive_response(source_node: str, hazard: str, severity: str,
                      confidence: float, source_trust: Optional[float]) -> dict:
    cfg = config()["adaptive_mesh"]
    w = cfg["weights"]
    sev = cfg["severity_norm"].get(severity.upper(), 0.5)
    conf = max(0.0, min(1.0, float(confidence)))
    trust = max(0.0, min(1.0, float(source_trust))) if source_trust is not None \
        else cfg["default_source_trust"]

    affected = []
    for rel in relations_for(source_node):
        other = rel["node"]
        if other["status"] != "online":
            affected.append({
                "node_id": other["node_id"], "relationship": rel["relationship_type"],
                "distance_km": rel["distance_km"], "adaptation_level": "UNAVAILABLE",
                "adaptation_score": 0.0,
                "reason": "Node offline — cannot adapt monitoring profile",
                "labeled_demo_relation": rel["labeled"],
            })
            continue
        rel_w = cfg["relationship_weights"].get(rel["relationship_type"], 0.5)
        prox = math.exp(-rel["distance_km"] / cfg["proximity_scale_km"])
        same_kind = other["kind"] == node_by(source_node)["kind"]
        rel_w *= (1.15 if same_kind else 1.0)  # same-hazard-type weighting
        score = round(min(1.0, w["severity"] * sev * conf
                          * rel_w * prox * (w["trust"] * trust + (1 - w["trust"]))), 3)
        lt = cfg["level_thresholds"]
        if score >= lt["critical_response"] or severity.upper() == "CRITICAL":
            level = "CRITICAL_RESPONSE"
        elif score >= lt["priority_watch"]:
            level = "PRIORITY_WATCH"
        elif score >= lt["heightened_watch"]:
            level = "HEIGHTENED_WATCH"
        else:
            level = "NORMAL"
        if severity.upper() == "CRITICAL" and level in ("HEIGHTENED_WATCH", "NORMAL"):
            level = "PRIORITY_WATCH"
        affected.append({
            "node_id": other["node_id"], "name": other["name"],
            "relationship": rel["relationship_type"], "distance_km": rel["distance_km"],
            "adaptation_score": score, "adaptation_level": level,
            "reason": f"{severity} {hazard} at {source_node} "
                      f"(confidence {conf:.2f}, source trust "
                      f"{'n/a' if source_trust is None else round(trust, 2)})",
            "labeled_demo_relation": rel["labeled"],
        })
    affected.sort(key=lambda x: -x["adaptation_score"])
    active = [a for a in affected if a["adaptation_level"] != "NORMAL"]
    return {
        "source_node": source_node, "hazard": hazard.upper(), "severity": severity.upper(),
        "confidence": round(conf, 2),
        "source_trust": round(trust, 2) if source_trust is not None else None,
        "network_response_active": len(active) > 0,
        "affected_nodes": active,
        "unaffected_nodes": [a for a in affected if a["adaptation_level"] == "NORMAL"],
        "labeling": ("RULE-BASED GRAPH ADAPTATION · relationships: geographic/same-zone "
                     "derived; corridor relations are CONFIGURED DEMO (not surveyed "
                     "hydrology)"),
    }


# ── Module 3: Blind Spot Intelligence ───────────────────────────────────────

def _fire_curve() -> dict:
    f = Path(__file__).resolve().parents[2] / "artifacts" / "fire_zone_susceptibility_v2.json"
    if not f.exists():
        f = Path(__file__).resolve().parents[2] / "artifacts" / "fire_zone_susceptibility.json"
    return json.loads(f.read_text(encoding="utf-8"))


def blind_spots() -> dict:
    cfg = config()["blind_spots"]
    w = cfg["weights"]
    reg = registry()
    nodes = [n for n in reg["nodes"] if n["status"] == "online"]
    flood_nodes = [n for n in nodes if n["kind"] == "flood"]

    fc = _fire_curve()
    today_key = datetime.now(timezone.utc).strftime("%m-%d")
    zones = fc.get("zones", {})

    rows = []
    n_lat = int((25.35 - 21.95) / 0.1) + 1
    n_lon = int((87.95 - 83.30) / 0.1) + 1
    for la in range(n_lat):
        for lo in range(n_lon):
            clat = 21.95 + (la + 0.5) * 0.1
            clon = 83.30 + (lo + 0.5) * 0.1
            # fire exposure: nearest zone's model value today (ML)
            best = min(zones.items(),
                       key=lambda kv: (kv[1]["lat"] - clat) ** 2 + (kv[1]["lon"] - clon) ** 2)
            fire_p = float(best[1]["curve"].get(today_key, 0.0))
            # flood proximity proxy: geometric decay to nearest active flood node
            d_flood = min((haversine_km(clat, clon, f["lat"], f["lon"]) for f in flood_nodes),
                          default=999.0)
            flood_proxy = math.exp(-d_flood / cfg["flood_proximity_scale_km"])
            exposure = round(100 * (w["fire"] * fire_p + w["flood_proximity"] * flood_proxy), 2)
            # coverage: nearest active node
            d_all = min((haversine_km(clat, clon, a["lat"], a["lon"]) for a in nodes),
                        default=999.0)
            coverage = math.exp(-d_all / cfg["coverage_scale_km"])
            score = round(exposure * (1 - coverage), 2)
            near = min(nodes, key=lambda a: haversine_km(clat, clon, a["lat"], a["lon"]))
            rows.append({
                "lat": round(clat, 3), "lon": round(clon, 3),
                "fire_susceptibility_today": round(fire_p, 4),
                "flood_proximity_index": round(flood_proxy, 3),
                "risk_exposure": exposure,
                "coverage": round(coverage, 3),
                "nearest_node_km": round(d_all, 1),
                "blind_spot_score": score,
            })
    rows.sort(key=lambda r: -r["blind_spot_score"])
    top = []
    for r in rows[: cfg["top_candidates"]]:
        r = dict(r)
        r["recommendation"] = (
            f"Analytical deployment recommendation (not an official instruction): "
            f"consider a monitoring node near {r['lat']:.2f} N, {r['lon']:.2f} E — "
            f"risk exposure {r['risk_exposure']:.0f}/100, nearest active node "
            f"{r['nearest_node_km']} km.")
        top.append(r)
    covered = sum(1 for r in rows if r["coverage"] >= 0.5)
    return {
        "engine": "COVERAGE ANALYSIS (rule-based/geometric)",
        "grid": "0.1° cells over the Jharkhand pilot bbox",
        "exposure_sources": {
            "fire": "FIRE_SUSCEPTIBILITY_MODEL v2 (trained ML, today's value)",
            "flood": "geometric proximity to flood nodes (proxy, not an official hazard map)",
        },
        "stats": {"cells": len(rows), "well_covered_cells": covered,
                  "blind_spot_cells": len(rows) - covered,
                  "median_coverage": round(float(np.median([r["coverage"] for r in rows])), 3)},
        "top_candidates": top,
        "labeling": "RULE-BASED SPATIAL ANALYSIS · fire exposure = MODEL PREDICTION · "
                    "flood proximity = geometric proxy (DEMO)",
    }


# ── Module 4: Consequence-Aware Risk Engine ─────────────────────────────────

def action_priorities(hazard_states: list[dict]) -> dict:
    """hazard_states: [{zone, hazard, severity, probability, trust?}]
    Exposure inputs come from config (OPERATOR-CONFIGURED DEMO values)."""
    cfg = config()["consequence_priority"]
    sev_norm = cfg["severity_norm"]
    cw = cfg["consequence_weights"]
    zones = cfg["zone_exposure_demo"]
    out = []
    for hs in hazard_states:
        zone = hs.get("zone")
        exp = zones.get(zone, {"population_exposure": 0.5, "critical_infrastructure": 0.3,
                               "vulnerability": 0.5})
        sev = sev_norm.get((hs.get("severity") or "MEDIUM").upper(), 0.5)
        prob = max(0.0, min(1.0, float(hs.get("probability", 0.5))))
        trust = max(0.0, min(1.0, float(hs.get("trust", 0.8))))
        hazard_term = sev * prob * trust
        consequence = (cw["population_exposure"] * exp["population_exposure"]
                       + cw["critical_infrastructure"] * exp["critical_infrastructure"]
                       + cw["vulnerability"] * exp["vulnerability"])
        priority = round(100 * (cfg["hazard_weight"] * hazard_term
                                + cfg["consequence_weight"] * consequence), 1)
        b = cfg["priority_bands"]
        band = ("CRITICAL ATTENTION" if priority >= b["critical"]
                else "HIGH PRIORITY" if priority >= b["high"]
                else "ELEVATED" if priority >= b["elevated"] else "MONITOR")
        drivers = []
        if exp["population_exposure"] >= 0.7:
            drivers.append("high population exposure")
        if exp["critical_infrastructure"] >= 0.5:
            drivers.append("critical infrastructure in area")
        if exp["vulnerability"] >= 0.55:
            drivers.append("elevated vulnerability")
        if trust < 0.7:
            drivers.append("reduced data trust")
        out.append({
            "zone": zone, "hazard": hs.get("hazard", "unknown"),
            "severity": (hs.get("severity") or "MEDIUM").upper(),
            "hazard_probability": round(prob, 3),
            "data_trust": round(trust, 2),
            "action_priority": priority, "band": band,
            "why": drivers or ["baseline exposure"],
            "exposure_inputs": {"population_exposure": exp["population_exposure"],
                                "critical_infrastructure": exp["critical_infrastructure"],
                                "vulnerability": exp["vulnerability"],
                                "labeling": "OPERATOR-CONFIGURED (DEMO) — replace with "
                                            "official population/infrastructure data"},
        })
    out.sort(key=lambda x: -x["action_priority"])
    for i, o in enumerate(out, 1):
        o["rank"] = i
    return {
        "engine": "EXPLAINABLE PRIORITIZATION (rule-based, configurable weights)",
        "formula": ("priority = 100 × (0.6 × severity × probability × trust "
                    "+ 0.4 × (0.5·population + 0.3·infrastructure + 0.2·vulnerability))"),
        "distinction": "HAZARD SEVERITY and ACTION PRIORITY are reported separately",
        "priorities": out,
    }
