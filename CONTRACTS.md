# SentinelGrid — System Contracts (frozen interfaces)

*Reference for changes that must not break working functionality. Any PR that
changes a field here must update backend schemas, frontend types, and tests
together.*

## 1. ML inference API (backend, port 8001) — STABLE

### `POST /predict`
Request `PredictRequest` (backend/app/schemas.py):
`station_id*`, `timestamp?`, `water_level?`, `rainfall?` (≥0), `discharge?`,
`temperature?`, `humidity?`, `datum?`, `stage_threshold?`, `readings[]`
(`{timestamp*, water_level?, rainfall?, discharge?, temperature?, humidity?}`,
NaN rejected).

Response `PredictResponse` (14 fields — mirrored by frontend
`InferencePrediction` in `frontend/src/lib/api/inference.ts`):
`station_id, prediction ("HIGH_WATER_EVENT"|"NO_HIGH_WATER_EVENT"), risk_level
("LOW"|"MEDIUM"|"HIGH"|"CRITICAL"|"INDICATIVE"), risk_score (0–1),
probabilities {high_stage_event, no_high_stage_event}, threshold_used,
timestamp, model_version, model_name, station_known, horizon_hours (6),
features_imputed[], history_hours`.

Errors: `422` field validation · `400` no telemetry · `503` degraded
(artifacts missing) · `500` opaque.

### `GET /health`, `GET /stations` — stable shapes (see schemas.py).

### Enhanced flood model (v3) — VALIDATED, NOT promoted
`ml/artifacts/flood_enhanced/model.joblib` improves the 2025 hold-out materially
(PR-AUC 0.629 → 0.870, ROC 0.801 → 0.885, F1 0.646 → 0.690; recall held at
0.919) using new causal features (12/24 h deltas, 72 h/168 h rain, slope,
POWER root-zone wetness, terrain, documented upstream pairs). NOT promoted:
the upstream features need multi-station serving state that `/predict` does
not carry. Promotion path documented in `ml/FEATURE_REGISTRY.md` §4.

### Severity bands (operational, backend/app/predictor.py)
`LOW < 2τ ≈ 0.094 ≤ MEDIUM < 0.35 ≤ HIGH < 0.70 ≤ CRITICAL`; unregistered
stations → `INDICATIVE`. τ = 0.0471 (bundle decision_threshold). **Do not
change without re-validating scenarios.**

## 2. Frontend inference client — STABLE
`fetchPrediction(payload)` posts `{station_id, timestamp, water_level,
rainfall, readings[]}` to `NEXT_PUBLIC_ML_API_URL` (default
`http://127.0.0.1:8001`), 8 s abort timeout, validates the response into
`InferencePrediction`. The ML payload station for the demo flood node is the
trained CWC station **"Jamshedpur"** (registry datum 111.0 m, θ = 5.54 m).

## 3. Demo scenario engine — STABLE
`frontend/src/lib/demo/scenarios.ts` — deterministic 168 h hydrographs for
NORMAL / WATCH / HIGH_RISK / CRITICAL, anchored to Jamshedpur stage stats
(datum 111 m, θ 5.54 m, observed 0–17.6 m). Validated against the live model
by `frontend/scripts/validate_scenarios.py` (LOW/MEDIUM/HIGH/CRITICAL must
hold). Changing anchors or backend bands requires re-running the validator.

## 4. Telemetry record (frontend `SensorReading`) — STABLE
`node_id*, timestamp*, water_level?, rainfall?, temperature?, humidity?,
smoke_level?, air_quality?, soil_moisture?, source, simulation`.
Units: water_level **m stage above gauge zero** (Jamshedpur datum 111.0 m),
rainfall mm/h, temperature °C, humidity %, smoke ppm, air_quality AQI,
soil_moisture %.

## 5. Node network (Jharkhand pilot)
Pilot hierarchy: `INDIA → JHARKHAND (ACTIVE PILOT) → EAST SINGHBHUM →
JAMSHEDPUR → zones → nodes`. Node registry + deployment statuses live in
`frontend/src/lib/geo/network.ts`. Mock/demo nodes are flagged `simulation:
true` in telemetry and `DEMO` in the UI; only the flood path is backed by the
trained model.

### Hazard detection authenticity (must stay labeled)
| Hazard | Engine | Label |
|---|---|---|
| Flood | GradientBoosting v2.0 via inference API | `AI MODEL ACTIVE` / `REAL ML` |
| Fire | frontend rule engine + `/v1/fire/susceptibility` (fire-susceptibility-v2.0-enhanced, FIRMS+POWER+terrain) | `EDGE RULE ENGINE` + `FIRE_SUSCEPTIBILITY_MODEL` |
| Air quality | threshold analysis | `THRESHOLD ANALYSIS` |
| Industrial | anomaly thresholds (demo) | `ANOMALY DETECTION` |
| Landslide | geo thresholds (demo) | `GEO THRESHOLDS` |

## 6. ESP32 telemetry ingestion (additive — backend/v1)
`POST /v1/ingest/telemetry` — see `backend/app/ingest.py` +
`backend/test_ingest.py`. Additive only; existing `/predict` / `/health` /
`/stations` shapes are untouched.

## 7. Local/LLM evaluation — STABLE
`EvaluationRun` (`lib/evaluation/*`): local rule assessment always runs;
LLM narrative is server-side only (`app/api/evaluate`), debounced, mockable
(`EVALUATION_MODE`).

## 8. Staged raw data — VIIRS active fire (NOT used in any training)

`ml/data/raw/firms_*` (junctions → `Downloads/DL_FIRE_*`) hold NASA FIRMS
VIIRS 375 m active-fire detections, all-India:

- `fire_archive_SV-C2_794276.csv` — VIIRS S-NPP, 2021-01-08 → recent, ~3.54 M
  rows, includes `type` (0 = vegetation fire, 2 = static/industrial source)
- `fire_archive_J1V-C2_794274.csv` — VIIRS NOAA-20, 2021-01-08 →, ~3.72 M rows
- `fire_nrt_J2V-C2_794275.csv` — NOAA-20 NRT, 2024-01-17 →, ~1.66 M rows
- `fire_nrt_SV-C2_794276.csv` / `fire_nrt_J1V-C2_794274.csv` — recent NRT tails

Schema: `latitude, longitude, brightness, scan, track, acq_date, acq_time,
satellite, instrument, confidence, version, bright_t31, frp, daynight[, type]`.

**Status: inventoried only — zero fire features in the training dataset; the
flood model never reads them.** Future uses: Jharkhand fire climatology layer
(filter bbox ≈ 21.9–25.4 N / 83.3–87.9 E), a real fire-risk model to replace
the frontend rule engine, and validation of that rule engine against archived
hotspots. `type=2` rows (gas flares) map to the industrial-node anomaly story.

## 9. Meta-Intelligence Layer (additive — backend/app/meta_intelligence/)

Rule-based/explainable system-level analysis — NOT hazard models:
`GET /v1/intelligence/trust/{node_id}` (POST for live snapshots) ·
`GET /v1/intelligence/network-response/{node_id}` ·
`GET /v1/intelligence/blind-spots` ·
`GET /v1/intelligence/action-priorities` ·
`GET /v1/intelligence/summary`.
All weights/thresholds in `backend/app/meta_intelligence/meta_intelligence_config.json`.
Exposure inputs for the priority engine are OPERATOR-CONFIGURED (DEMO) until
official population/infrastructure layers are integrated. Docs: META_INTELLIGENCE.md.
