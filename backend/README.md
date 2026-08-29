# SentinelGrid Inference Service (backend)

Production-style **FastAPI** service that serves the trained flood
stage-exceedance model (`ml/artifacts/`) to the SentinelGrid frontend.

```
Frontend (Next.js :3000)
      │  POST /predict  (CORS-enabled)
      ▼
backend (:8001, FastAPI)  ──loads once at startup──▶  ml/artifacts/
      │                                                   model.joblib
      ▼                                                   preprocessor.joblib
station registry + feature builder                       feature_names.json
      │                                                   model_metadata.json
P(stage(t+6h) ≥ θ_station) risk score
```

The LLM explanation layer stays in the frontend's own `/api/evaluate` route —
this service only serves the **edge-model** risk score, fully offline.

## Start the backend

```bash
cd backend
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements.txt   # Linux/Mac: .venv/bin/pip
.venv/Scripts/python -m uvicorn app.main:app --host 127.0.0.1 --port 8001
```

- Swagger docs: `http://127.0.0.1:8001/docs`
- Health: `http://127.0.0.1:8001/health`

The model, preprocessor, feature metadata, station registry and label
thresholds are loaded **once** at startup.

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `ML_ARTIFACTS_DIR` | `../ml/artifacts` | trained model artifacts |
| `CORS_ORIGINS` | `http://localhost:3000,http://127.0.0.1:3000` | allowed browser origins |
| `BACKEND_HOST` / `BACKEND_PORT` | `127.0.0.1` / `8001` | bind address |
| `DEFAULT_STAGE_THRESHOLD_M` | `8.0` | label threshold for untrained stations |

## Endpoints

### `POST /predict`

Request (realistic sensor payload):

```json
{
  "station_id": "Adityapur",
  "timestamp": "2025-08-29T14:00:00Z",
  "water_level": 4.35,
  "rainfall": 18.5,
  "temperature": 29.4,
  "humidity": 78,
  "readings": [
    {"timestamp": "2025-08-29T13:00:00Z", "water_level": 4.2, "rainfall": 12.0},
    {"timestamp": "2025-08-29T12:00:00Z", "water_level": 4.05, "rainfall": 9.0}
  ]
}
```

- `readings` (optional, preferred): recent hourly window — lags, rolling
  statistics and baselines are derived from it exactly like training.
- `water_level` / `rainfall` (current values) are always appended as the
  latest sample.
- `temperature` / `humidity` are accepted for sensor-payload compatibility;
  the flood model does not use them.
- `datum` / `stage_threshold` override the station registry values.

Response:

```json
{
  "station_id": "Adityapur",
  "prediction": "HIGH_WATER_EVENT",
  "risk_level": "HIGH",
  "risk_score": 0.62,
  "probabilities": {"high_stage_event": 0.62, "no_high_stage_event": 0.38},
  "threshold_used": 0.047,
  "timestamp": "2026-08-29T…",
  "model_version": "flood-stage-exceedance-v2.0",
  "model_name": "gradient_boosting",
  "station_known": true,
  "horizon_hours": 6,
  "features_imputed": [],
  "history_hours": 30
}
```

Errors: `422` validation_error (bad payload shape/ranges), `400` no usable
telemetry, `404` unknown route, `503` model not loaded, `500` internal.

### `GET /health`

```json
{
  "status": "ok", "model_loaded": true,
  "model_version": "flood-stage-exceedance-v2.0",
  "model_name": "gradient_boosting", "inference_ready": true,
  "stations_registered": 22, "feature_count": 34,
  "artifact_dir": "…/ml/artifacts"
}
```

### `GET /stations`

Registered CWC stations with gauge datum, coordinates and trained label
thresholds.

## Frontend connection

CORS allows `http://localhost:3000` (configure extra origins via
`CORS_ORIGINS`). From a Next.js client component or route handler:

```ts
const res = await fetch("http://127.0.0.1:8001/predict", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    station_id: "Adityapur",
    water_level: 4.35,
    rainfall: 18.5,
    readings: [{ timestamp: "2025-08-29T13:00:00Z", water_level: 4.2, rainfall: 12 }],
  }),
});
const risk = await res.json();
```

## Tests

```bash
# terminal 1
.venv/Scripts/python -m uvicorn app.main:app --port 8001
# terminal 2
.venv/Scripts/python test_service.py
```

Covers: health, realistic prediction, cold-start imputation, unknown station
flagging, invalid payloads (422), missing telemetry (400), 404s.

## Limitations

- History is in-memory per request (stateless service); a production system
  would persist station telemetry windows.
- Flood model only; fire/AQ models are future milestones (FIRMS data already
  audited under `ml/data/raw/`).
- Scores are P(stage exceedance), not calibrated probabilities.
