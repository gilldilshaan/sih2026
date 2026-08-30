# Meta-Intelligence Layer — Technical Report

*2026-08-29 · Additive system-intelligence layer above the hazard engines.
RULE-BASED / GEOMETRIC / EXPLAINABLE analysis only — **no new trained models**;
the trained models (flood v2/v3, fire-susceptibility v2) are inputs.*

**What the platform now answers beyond "what hazard was detected":**
1. *Can we trust this data?* — Sensor Trust Engine
2. *What other nodes should adapt?* — Adaptive Response Mesh
3. *Where are we unable to observe risk?* — Blind Spot Intelligence
4. *Where should authorities act first?* — Consequence-Aware Risk Engine

---

## 1. Data availability audit → implementation plan

See `ml/DATA_AVAILABILITY_AUDIT.md`. Summary:
- **Built immediately (available/derivable):** trust engine, adaptive mesh,
  blind-spot coverage analysis, hazard/confidence/trust terms of prioritization.
- **Partial by design (documented):** the consequence terms of the priority
  engine (population/infrastructure/vulnerability) use **operator-configured
  DEMO values** in `meta_intelligence_config.json` until official layers
  (WorldPop/Census, public infrastructure POI) are integrated. Labeled
  `OPERATOR-CONFIGURED (DEMO)` in every response.
- **Excluded:** travel-time hydrology (no survey data); official hazard maps
  (none downloaded — fire exposure instead uses the trained susceptibility
  model; flood exposure uses a labeled geometric proximity proxy).

## 2. Architecture & API (all additive; nothing existing changed)

```
HAZARD ENGINES (flood ML · fire ML · rule engines)
        ↓ (severity, confidence, telemetry snapshot)
/v1/intelligence/trust/{node_id}            POST (live snapshot) / GET (registry-default)
/v1/intelligence/network-response/{node_id} GET  ?hazard&severity&confidence&trust
/v1/intelligence/blind-spots                GET
/v1/intelligence/action-priorities          GET  ?hazard&severity&probability&trust
/v1/intelligence/summary                    GET
```

Code: `backend/app/meta_intelligence/` — `core.py` (algorithms),
`router.py` (endpoints), `meta_intelligence_config.json` (ALL weights and
thresholds), `network_registry.json` (nodes + labeled relationships).
UI: `frontend/src/components/dashboard/MetaIntelligencePanel.tsx`
(Command Center, below the alert rail).

## 3. Algorithms (exact, all weights configurable)

**Sensor Trust (0–100).** Weighted sum:
`0.25·health + 0.25·temporal_consistency + 0.20·network_consensus
+ 0.15·freshness + 0.15·anomaly_normalcy`.
- *health* = 0.5·battery + 0.3·signal(norm) + 0.2·status (DEMO metadata).
- *temporal_consistency* = 100 inside 1.5 robust sigmas (median/MAD of the
  node's own window), decaying to 0 at 12σ; a per-hazard rate-of-change limit
  (flood: 1.0 m/15 min) caps it at 30 when violated.
- *freshness* = 100/65/20 by configurable per-hazard age thresholds.
- *network_consensus* = 100 when the reading is within 2σ of same-kind
  neighbors inside a 25 km radius; degrades with disagreement but never below
  a floor of 40, and **never suppresses an alert** — instead, high hazard +
  low trust yields the explicit qualifier `HAZARD REQUIRES VERIFICATION`.
- *anomaly_normalcy* = 100 − min(100, 10·robust-z). Bands: ≥90 HIGH, ≥70 GOOD,
  ≥40 DEGRADED, else LOW/VERIFY.

**Adaptive Response Mesh.** For each related node:
`score = min(1, w_sev·severity_norm × w_conf·confidence × w_rel(relationship)
× exp(−distance/15 km) × (0.8·source_trust + 0.2))`, with
`severity_norm` LOW .25 / MEDIUM .50 / HIGH .75 / CRITICAL 1.00 and
relationship weights hydrological_documented 1.0 · configured_demo_corridor
0.9 · same_zone 0.75 · same_hazard_type ×1.15 bonus · geographic_neighbor 0.6.
Levels: ≥0.78 CRITICAL_RESPONSE, ≥0.55 PRIORITY_WATCH, ≥0.30
HEIGHTENED_WATCH, else NORMAL (a CRITICAL source forces ≥ PRIORITY_WATCH).
Relationships are labeled: derived geographic/same-zone, or
`configured_demo_corridor` for the demo flood-node pair (no surveyed
hydrology is claimed).

**Blind Spot Intelligence.** Over the 1,645-cell 0.1° pilot grid:
`risk_exposure = 100 × (0.6 · fire_susceptibility_today + 0.4 ·
exp(−d_nearest_flood_node/15 km))` (fire term = trained model output;
flood term = labeled geometric proxy);
`coverage = exp(−d_nearest_active_node/20 km)`;
`blind_spot_score = risk_exposure × (1 − coverage)`. Top cells become
deployment candidates, each labeled *"Analytical deployment recommendation —
not an official instruction."*

**Consequence-Aware Action Priority.**
`priority = 100 × (0.6 × severity_norm × probability × trust + 0.4 ×
(0.5·population_exposure + 0.3·critical_infrastructure + 0.2·vulnerability))`.
Severity and action priority are reported **separately** — a HIGH hazard with
high exposure can outrank a CRITICAL hazard with none, and every entry carries
a plain-language `why` breakdown. Exposure values are OPERATOR-CONFIGURED
(DEMO) until official population/infrastructure data is integrated.

## 4. Demo scenarios (all driven by the existing scenario buttons)

1. **Flood propagation** — run `CRITICAL`: trust badge evaluates the gauge
   window; the mesh activates (corridor node JH-FLD-002 → PRIORITY_WATCH+);
   the action board ranks Jamshedpur zones first.
2. **Suspicious sensor** — inject a spike into the trust POST payload
   (or use any jump > 1 m/15 min): trust drops, explanation shows
   "POSSIBLE SENSOR ANOMALY", and a CRITICAL hazard with low trust displays
   `HAZARD REQUIRES VERIFICATION` instead of a confident alert.
3. **Coverage gap** — `/v1/intelligence/blind-spots` (and the panel section)
   lists the highest-risk, least-observed cells with distance-to-node and an
   analytical deployment recommendation.
4. **High consequence, moderate hazard** —
   `/v1/intelligence/action-priorities?severity=MEDIUM&probability=0.5` still
   ranks the Jamshedpur Industrial Belt above empty zones: severity ≠ priority.

## 5. What is real / rule-based / demo

| Component | Nature |
|---|---|
| Flood exceedance | **ML** (GradientBoosting v2 production; v3 enhanced validated) |
| Fire susceptibility | **ML** (HistGB v2 enhanced, serving) |
| Fire real-time detection | **RULE ENGINE** (node thresholds) + FIRMS hotspots |
| Sensor trust | **RULE-BASED TRUST ANALYSIS** (deterministic, explainable) |
| Adaptive mesh | **RULE-BASED GRAPH ADAPTATION** (configured demo corridor labeled) |
| Blind spots | **RULE-BASED COVERAGE ANALYSIS** (fire term = ML model) |
| Action priority | **EXPLAINABLE PRIORITIZATION** (exposure inputs = DEMO config) |
| Non-flood node telemetry | **DEMO** data |

## 6. Limitations & next steps

- No real hardware telemetry yet — trust health inputs and node windows are
  demo/scenario data until ESP32 nodes ship.
- Consequence exposure inputs are operator-configured; integrate WorldPop/Census
  population and public infrastructure POI layers next.
- Upstream/downstream mesh relations remain limited to the documented CWC pairs;
  a surveyed river topology would upgrade them from demo corridors.
- Trust consensus assumes comparable co-located sensors; sparse networks default
  to neutral.
- Blind-spot flood exposure is a proximity proxy — replace with official flood
  hazard maps when accessible.

## 7. Validation

`backend/test_meta.py` — **28 checks** covering every scenario class in the
spec (normal/offline/stale/impossible-jump/neighbor-disagreement sensors;
mesh severity gating + relationship weighting + low-trust restraint; blind-spot
ordering/labels; consequence exposure ranking + severity/priority separation;
summary completeness; regression on flood/fire/ingest endpoints). Full suite
state at time of writing: backend 25+18+12+28 = **83 checks**, ML **17**,
flood scenarios **4/4**, frontend build clean.
