# SentinelGrid — Environmental Intelligence Network · System Architecture

SentinelGrid is an environmental early-warning system for flood hazards in the
Subarnarekha–Burhabalang river basins (Jharkhand / Odisha, India). It ingests
real Central Water Commission (CWC) telemetry, engineers causal hydrological
features, scores flood risk with a trained gradient-boosting model served by a
FastAPI inference service, and presents live operational awareness through a
Next.js control-room dashboard.

```
┌──────────────────────────────────────────────────────────────────────────┐
│  SENSOR LAYER                                                            │
│  CWC river gauges (water level) · rain gauges · field IoT nodes          │
└──────────────┬───────────────────────────────────────────────────────────┘
               │ raw hourly CSV / telemetry feed
┌──────────────▼───────────────────────────────────────────────────────────┐
│  EDGE / DATA PROCESSING                     ml/src/ingestion, backend    │
│  CSV loaders · station inventory · name matching · hourly resample      │
│  quality audit (gaps, spikes, unit errors) · tz normalization (UTC)     │
└──────────────┬───────────────────────────────────────────────────────────┘
               │ canonical station series (stage, rain, discharge)
┌──────────────▼───────────────────────────────────────────────────────────┐
│  FEATURE ENGINEERING                        ml/src/features, backend/app │
│  34 causal features: stage lags/deltas · rolling mean/std/min/max       │
│  (6 h–168 h) · baseline deviation · 30-day range position               │
│  rainfall sums/max/intensity/acceleration · calendar (hour, season)     │
│  Missing telemetry is NEVER interpolated (min_count + gap-count flags)  │
└──────────────┬───────────────────────────────────────────────────────────┘
               │ feature vector at time t
┌──────────────▼───────────────────────────────────────────────────────────┐
│  ML MODEL                                   ml/artifacts/model.joblib    │
│  sklearn GradientBoosting (150 × depth-3, lr 0.08)                      │
│  target: P(stage(t+6h) ≥ θ_station) — per-station trained threshold     │
│  θ = 98th percentile of training-period stage per gauge                 │
│  artifacts: model.joblib · preprocessor state · ONNX export · metadata  │
└──────────────┬───────────────────────────────────────────────────────────┘
               │ probability + risk level
┌──────────────▼───────────────────────────────────────────────────────────┐
│  PREDICTION API                             backend/ (FastAPI, port 8001)│
│  POST /predict · GET /health · GET /stations                            │
│  Pydantic validation · 422/400/503 semantics · CORS · model loaded ONCE │
│  degraded 503 mode if artifacts missing · 8 s client-side timeout       │
└──────────────┬───────────────────────────────────────────────────────────┘
               │ typed JSON (InferencePrediction)
┌──────────────▼───────────────────────────────────────────────────────────┐
│  DASHBOARD                                  frontend/ (Next.js, port 3000)
│  control-room UI: ACIV-style MapLibre hazard map · risk panel ·         │
│  telemetry cards · trend charts · node network · model status chip      │
│  demo scenarios inject realistic gauge weeks → scored by the real model │
└──────────────┬───────────────────────────────────────────────────────────┘
               │ severity ≥ threshold
┌──────────────▼───────────────────────────────────────────────────────────┐
│  ALERTS                                                                  │
│  alert rail + map markers · severity from model response ·              │
│  acknowledge workflow · LLM-enhanced narrative (server-side key)        │
└──────────────────────────────────────────────────────────────────────────┘
```

---

## Deployment hierarchy (Jharkhand pilot)

```
INDIA (national architecture preview — /national)
  └── JHARKHAND · ACTIVE PILOT (/dashboard command center)
        └── EAST SINGHBHUM district
              ├── Subarnarekha Basin zone ... JH-FLD-001 (real ML), JH-FLD-002
              ├── Jamshedpur Industrial Belt ... JH-IND-001, JH-AIR-001
              └── Dalma Hills zone ... JH-FIRE-001, JH-LSL-001
```
Adding a state/district = a registry entry in
`frontend/src/lib/geo/network.ts` plus node onboarding; the inference API,
risk bands and alert flow are state-agnostic. ESP32 nodes ingest through
`POST /v1/ingest/telemetry` (hazard router: flood → trained model; other
hazards → rule engines). Contracts: CONTRACTS.md.

## Component reference

### 1. Sensor layer — `ml/data/` (CWC exports), `frontend/src/lib/api/mock.ts`
- **Real data:** hourly CWC river-water-level CSVs (`rwl_*`) and daily rain
  gauge CSVs (`rain_*`) for 22 stations, 2021–2025. Station inventory and
  cross-matching are documented in `ml/reports/data_inventory.md`.
- **Field IoT nodes:** the dashboard's node registry (flood / fire / air
  nodes) simulates the edge-device layer for the network view; in demo
  scenarios the flood node is bound to the real trained CWC gauge
  **Jamshedpur (Subarnarekha river, datum 111.0 m)**.

### 2. Edge / data processing
- **Training side (`ml/src/ingestion`, `ml/src/preprocessing`):** loads every
  CSV, normalizes timestamps to UTC, resamples to a strict hourly grid
  (**no interpolation** — gaps stay gaps and are flagged), audits unit errors
  and spikes (`ml/DATA_AUDIT.md`), and matches rain gauges to river gauges by
  station name (22/22 matched; discharge had zero station overlap with WL
  gauges — documented limitation).
- **Serving side (`backend/app/features.py`):** mirrors the exact training
  feature math on an incoming telemetry window (hourly resample, causal
  lags/rolls, naive-UTC truncation at the observation time — no future data
  can leak in).

### 3. Feature engineering — `ml/src/features/build.py`
34 features, all causal (only information available at prediction time t):

| Group | Features |
|---|---|
| Stage persistence | `stage_lag_1h/3h/6h/24h` |
| Stage change | `stage_delta_1h/3h/6h` |
| Rolling stats | mean/std/max/min over 6 h/24 h, mean over 168 h |
| Baseline anomaly | `stage_baseline_dev_168h`, `stage_range_pos_720h` |
| Rainfall | sums over 1–48 h, 3 h/6 h maxima, mean intensity, acceleration |
| Data quality | `rain_nan_count_24h` (exposes sensor gaps instead of hiding them) |
| Calendar | hour, weekday, month, season, `is_monsoon` |

### 4. ML model — `ml/`, artifacts in `ml/artifacts/` (+ `backend/artifacts/`)
- **Task:** binary classification — will the stage cross the station's flood
  threshold within the next 6 hours?
- **Label:** `stage(t+6h) ≥ θ_station`, θ = training-period P98 per station
  (7 stations had enough clean data to label: Jamshedpur θ = 5.54 m,
  Adityapur θ = 46.29 m, … — see `ml/artifacts/station_thresholds.csv`).
- **Model:** sklearn `GradientBoostingClassifier` (150 estimators, depth 3,
  learning rate 0.08), selected over RandomForest / XGBoost / LightGBM /
  logistic baselines via time-ordered validation (see
  `ml/reports/model_comparison.md`). No random splits are used anywhere —
  only forward-chaining `TimeSeriesSplit`.
- **Operating threshold:** τ = 0.0471 (F1-optimal on validation).
- **Headline metrics** (2025 hold-out year, 179,020 rows):
  recall **0.925**, precision **0.496**, F1 **0.646**, ROC-AUC **0.801**,
  PR-AUC **0.629**, 467/475 event blocks detected with a **24 h median lead
  time**. Full history in `ml/ML_TRAINING_REPORT.md` and
  `ml/VALIDATION_REPORT.md`.
- **Deployment bundle:** `model.joblib` carries the sklearn pipeline plus the
  preprocessor as a **plain state dict** (medians + column lists), so the
  backend reconstructs it without importing any `ml/` code — the backend
  needs only sklearn + joblib + pandas. An ONNX export exists for future edge
  deployment (`ml/reports/edge_deployment_report.md`).

### 5. Prediction API — `backend/`
- FastAPI + uvicorn, model loaded **once** at startup (lifespan).
- `POST /predict` — accepts a station id plus an hourly telemetry window;
  returns probability, risk level, imputed-feature list, model identity.
- Risk bands (operational, over the uncalibrated score):
  **LOW < 2τ ≈ 0.094 ≤ MEDIUM < 0.35 ≤ HIGH < 0.70 ≤ CRITICAL** for trained
  stations; unknown stations are flagged `INDICATIVE` rather than pretending
  confidence.
- Failure semantics: `422` field-level validation, `400` empty telemetry,
  `503` degraded mode when artifacts are missing, `500` generic (no stack
  traces to clients). CORS restricted to the dashboard origins.

### 6. Dashboard — `frontend/`
- Next.js 16 (App Router, Turbopack), React 19, TypeScript strict, Tailwind
  CSS v4 design tokens, Geist type. Chart-paper-dark "ACIV" aesthetic with a
  MapLibre GL map (OSM raster tiles, CSS-inverted for the operational look).
- Typed inference client `src/lib/api/inference.ts` (8 s abort timeout,
  runtime response validation) feeds the **AI prediction · ML model** panel:
  risk score, P(high-stage event · 6 h), band, model name/version, scored-at
  time, station-known flag, and an explicit uncalibrated-confidence note.
- **MODEL STATUS chip** in the header: online / checking / offline.
- The local rule-based assessment always runs (offline resilience); the
  optional LLM narrative is requested **server-side** (`app/api/evaluate`)
  with debouncing — the API key never reaches the browser.
- **Demo scenarios** (`src/lib/demo/scenarios.ts`): four realistic monsoon
  hydrographs for the trained Jamshedpur gauge. Each scenario is a week of
  hourly telemetry passed through the real model — dashboard metrics, risk
  level, map marker and alerts all react to the model's genuine response.
  Validated by `frontend/scripts/validate_scenarios.py`.

### 7. Alerts — `frontend/src/components/alerts/*`
Alert rail + acknowledge workflow; scenario alerts are generated from the
model's returned level and score (never hardcoded per scenario); map markers
reflect alert severity. In a production deployment this layer fans out to
SMS/email/push — out of scope for the current build.

---

## Data flow summary (demo path)

1. Demo user clicks **CRITICAL** → `buildScenarioSeries("critical")` emits 168
   hourly samples ending at the current hour (gauge 118.15 m = 7.15 m stage,
   22 mm/h rain).
2. Dashboard posts the window to `POST /predict` with `station_id=Jamshedpur`.
3. Backend builds the 34 features causally, imputes none (full week present),
   and the GradientBoosting scores **P = 0.707 → CRITICAL**.
4. Dashboard updates the ML panel, MODEL STATUS, telemetry cards, trend
   charts, map marker and raises an alert carrying the model's own level and
   score.
