# SentinelGrid — FINAL_PROJECT_STATUS

*Audit date: 2026-08-29 · full engineering audit (Phases 1–6) completed*

---

## 1. Project architecture

See **[SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md)** for the full
layer-by-layer reference. Summary:

```
CWC sensor data → ingestion/quality audit → 34 causal features
  → GradientBoosting exceedance model → FastAPI prediction API (:8001)
  → Next.js control-room dashboard (:3000) → alerts
```

- `ml/` — isolated training pipeline (Python 3.11 venv, sklearn/XGBoost/
  LightGBM, ONNX export, 11 unit tests).
- `backend/` — self-contained FastAPI inference service (loads model once,
  Pydantic schemas, degraded-503 mode, CORS, 25 live tests).
- `frontend/` — Next.js 16 / React 19 / Tailwind v4 dashboard with MapLibre
  hazard map, typed ML inference client, MODEL STATUS chip, LLM-narrative
  route (server-side key), and demo scenario engine.

## 2. ML model status

| Item | Value |
|---|---|
| Model | sklearn `GradientBoostingClassifier` (150×d3, lr 0.08) |
| Task | P(stage(t+6 h) ≥ θ_station) — per-station trained threshold |
| Data | Real CWC hourly WL + rain, 22 stations, 2021–2025 (831,545 labelled rows) |
| Labelled stations | 7 (θ = train-period P98; e.g. Jamshedpur 5.54 m, Adityapur 46.29 m) |
| Operating threshold | τ = 0.0471 (F1-optimal on time-ordered validation) |
| Artifacts | model.joblib (self-contained state-dict preprocessor), model.onnx, metadata, thresholds |

**2025 hold-out year (179,020 rows, strictly after training):** accuracy
0.601 · precision 0.496 · recall **0.925** · F1 0.646 · ROC-AUC 0.801 ·
PR-AUC 0.629 · 467/475 event blocks detected · **24 h median lead time**.
Honest caveats (documented in UI + docs): score is uncalibrated; pool-wide
precision is weak by design (recall prioritized); no discharge feature
(zero overlapping gauges); 15 of 22 stations lack clean labels and are
scored INDICATIVE.

## 3. Backend status — ✅ production-ready for demo

- `POST /predict`, `GET /health`, `GET /stations`; model loaded once.
- Tests: **25/25 pass** (`backend/test_service.py`) incl. 422/400/404 and
  cold-start imputation cases.
- Reliability verified: normal startup (~3 s) · **degraded 503 mode with
  missing artifacts** (tested on :8002 with empty dir) · CORS preflight ·
  `pip check` clean · predictions logged with full provenance
  (station/risk/level/known/history/imputed).
- Audit fixes applied: risk-band recalibration (below), duplicate imports
  removed in `app/predictor.py`.

## 4. Frontend status — ✅ demo-ready

- `tsc --noEmit`: **0 errors** · `npm run build`: **success** · production
  `next start` boots and serves (`/` and `/dashboard` → 200).
- Typed ML client (`lib/api/inference.ts`): 8 s timeout, response
  validation, graceful offline state (no stack traces — verified in browser).
- MODEL STATUS chip: online / checking / offline (verified live).
- Dev server hot-reload verified; mock/proxy fallback preserved.
- Known pre-existing quirk (documented, low priority): `lib/api/client.ts`
  builds a path as `/api` + telemetry path without a separating slash and
  currently works only via the proxy fallback.

## 5. End-to-end status — ✅ VERIFIED

Full chain exercised in a real (headless Chromium) browser against the live
service: dashboard → scenario telemetry → `POST /predict` (168 h window,
`station_known=true`, `imputed=0`) → model probability → band → UI panel +
alert + map marker. Backend log confirms identical scores server-side.

**Demo scenarios (all pass through the REAL model; validated by
`frontend/scripts/validate_scenarios.py` + browser E2E):**

| Scenario | Gauge state (Jamshedpur, datum 111 m) | Model response |
|---|---|---|
| NORMAL | 4.3 m stage, drizzle | 0.009 · LOW |
| WATCH | 5.5 m stage, rain burst 16 mm/h | 0.269 · MEDIUM |
| HIGH RISK | 6.5 m stage, 30 mm/h sustained | 0.621 · HIGH |
| CRITICAL | 7.15 m stage (above θ = 5.54), 32 mm/h | 0.707 · CRITICAL |

## 6. Test matrix (Phase 6 final sweep)

| Check | Result |
|---|---|
| ML pipeline unit tests (`ml/tests`) | 11/11 pass |
| Backend service tests (`backend/test_service.py`) | 25/25 pass |
| Scenario↔model validation script | 4/4 bands correct |
| Frontend `tsc --noEmit` | 0 errors |
| Frontend `npm run build` | success |
| Production server boot + serve | 200 on `/`, `/dashboard` |
| Browser E2E (4 scenarios, online state) | all PASS |
| Backend-offline UI degradation | graceful, verified |
| Missing-artifacts degraded API | 503 + `degraded` health |
| `pip check` (backend + ml venvs) | no broken requirements |

## 7. Known limitations

1. Score is an **uncalibrated** GradientBoosting output — bands are
   operational cut-offs anchored at the trained alert threshold (τ), not
   calibrated probabilities (stated in the UI).
2. Demo-node IDs (`FLOOD-01`…) are not in the training registry →
   **INDICATIVE** scoring on the default feed; demo scenarios bind to the
   real trained station **Jamshedpur** for trained-station scoring.
3. Risk-band edges were recalibrated during this audit (old CRITICAL edge
   0.75 was empirically unreachable; new edges: 2τ ≈ 0.094 / 0.35 / 0.70).
4. Model probability is weakly calibrated pool-wide (82 % alert rate at τ on
   training data; precision 0.50 on test) — recall prioritized for early
   warning.
5. No discharge feature (no station overlap in CWC data).
6. 15/22 stations registered but unlabelled (INDICATIVE only).
7. Demo scenario telemetry is synthetic (realistic hydrographs through the
   real model); live CWC API ingestion is future work.
8. `lib/api/client.ts` leading-slash quirk (masked by proxy fallback).

## 8. Remaining work (post-demo roadmap)

- Probability calibration per station (isotonic on time-ordered folds).
- Expand labelled-station coverage; per-station score calibration.
- Live ingestion bridge from the CWC data portal → `/predict`.
- Alert fan-out (SMS/email) + persistence layer for predictions/alerts.
- Auth + multi-tenant deployment hardening for production.

## 9. Quick start

```bash
# Terminal 1
cd backend && .venv/Scripts/python -m uvicorn app.main:app --host 127.0.0.1 --port 8001

# Terminal 2
cd frontend && npm run dev
# open http://localhost:3000/dashboard  (scenarios at the bottom; deep links: /dashboard?scenario=critical)
```
