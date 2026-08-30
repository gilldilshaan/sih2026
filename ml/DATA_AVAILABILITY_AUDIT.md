# META-INTELLIGENCE LAYER — DATA AVAILABILITY AUDIT

*2026-08-29 · produced BEFORE implementation, per the module requirements.
Classifies every input the four modules need: already available / derivable
from existing data / requires an external dataset.*

## Module 1 — Adaptive Response Mesh

| Input | Class | Source / note |
|---|---|---|
| Node locations, types, zones | **AVAILABLE** | `frontend/src/lib/geo/network.ts` + backend network registry mirror |
| Pairwise distance (km) | **DERIVABLE** | haversine |
| same_zone / geographic_neighbor relations | **DERIVABLE** | registry + distance threshold |
| upstream/downstream relations | **PARTIAL — documented pairs only** | Only the CWC pairs used by flood v3 (Adityapur→Jamshedpur, Chandil Dam→Jamshedpur, Jamshedpur→Ghatsila) are hydrologically documented. Demo flood nodes JH-FLD-001/002 get an explicitly labeled `configured_demo_corridor` relation (same-river proximity). No invented topology. |
| source severity / confidence | **AVAILABLE** | flood ML response, fire susceptibility, rule-engine severities (caller-supplied to the API) |
| source data trust | **DERIVABLE** | Sensor Trust Engine (Module 2) |
| travel-time minutes | **NOT AVAILABLE** | omitted (optional field) |

## Module 2 — Sensor Trust Engine

| Input | Class | Source / note |
|---|---|---|
| recent reading window per node | **AVAILABLE** (frontend-held) | live feed: mock/scenario telemetry; real deployments: ingest stream. Passed to the trust endpoint as a snapshot. |
| battery / signal (health) | **AVAILABLE** (demo) | node registry metadata — labeled demo until real hardware |
| freshness | **DERIVABLE** | time since last reading vs configurable thresholds per hazard type |
| temporal consistency / anomaly | **DERIVABLE** | robust z-score vs node window + rate-of-change limit (configurable per hazard type) |
| neighbor consensus | **DERIVABLE** | same-kind neighbors within configurable radius; disagreement reduces trust toward a floor only (localized hazards may legitimately differ) — never suppresses alerts |

## Module 3 — Blind Spot Intelligence

| Input | Class | Source / note |
|---|---|---|
| active-node coverage (distance to nearest active node) | **DERIVABLE** | registry over a 0.1° grid (1,645 cells, matches the fire grid) |
| fire exposure | **AVAILABLE (ML)** | fire-susceptibility-v2.0 model, per-day zone curves |
| flood exposure | **DERIVABLE PROXY** | distance-decay to nearest flood node — labeled geometric proxy, not an official hazard map |
| data freshness penalty | **DERIVABLE** | share of nodes reporting within freshness window (frontend-supplied live; backend uses registry status) |
| official flood hazard zones / population / infrastructure | **EXTERNAL — NOT FETCHED** | recommended sources: official disaster-authority hazard layers, WorldPop/Census population, public infrastructure POI layers. Until integrated, the Consequence engine treats exposure inputs as **operator-configured DEMO values**. |

## Module 4 — Consequence-Aware Risk Engine

| Input | Class | Source / note |
|---|---|---|
| hazard severity + probability | **AVAILABLE** | flood ML / fire ML / rule engines |
| data trust | **DERIVABLE** | Module 2 |
| population exposure, critical infrastructure, vulnerability | **EXTERNAL — OPERATOR-CONFIGURED (DEMO)** for now | per-zone 0–1 values in `meta_intelligence_config.json`, clearly labeled; official data (WorldPop, Census, public POI) is the documented upgrade path. Module capability = PARTIAL until then. |

## Verdict

Modules 1, 2, 3 are fully buildable now from available/derivable data.
Module 4 is buildable as an **explainable prioritization engine with
operator-configured (DEMO) exposure inputs** — the hazard/confidence/trust
terms are real; the consequence terms are config-declared until official
population/infrastructure layers are added.
