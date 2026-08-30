# SentinelGrid — Demo Guide (SIH Presentation)

Everything you need to run and present the Environmental Intelligence Network.
Total setup time on the demo laptop: **under 2 minutes** (backend already
trained and packaged).

---

## 1. Start the project

Open two terminals in the project root `SIH2026/`.

**Terminal 1 — ML inference backend (start first):**

```bash
cd backend
.venv/Scripts/python -m uvicorn app.main:app --host 127.0.0.1 --port 8001
```

Wait for `inference service ready` in the log (≈ 3 s). Verify:
<http://127.0.0.1:8001/health> → `"status":"ok","inference_ready":true`.

**Terminal 2 — Dashboard:**

```bash
cd frontend
npm run dev
```

Open <http://localhost:3000/dashboard>.

> Sanity check: the header should show **● Connected** and **● Model online**.
> If `Model offline` appears, the backend isn't running — the dashboard still
> works with its local assessment, but the ML panel will say the prediction
> service is unreachable.

Optional — retrain / re-validate the ML pipeline (not needed to demo):

```bash
cd ml
.venv/Scripts/python train.py          # full training (≈ minutes)
.venv/Scripts/python evaluate.py       # 2025 hold-out metrics
.venv/Scripts/python -m pytest tests -q
```

## 1b. What you are showing

SentinelGrid is presented as the **Jharkhand Environmental Intelligence
Network (pilot deployment)**: `India → Jharkhand → East Singhbhum →
Jamshedpur → nodes`. Pages: `/dashboard` (Command Center), `/national`
(architecture preview — future states are explicitly not simulated),
`/architecture` (node hardware flow + hazard authenticity matrix + ESP32
ingest contract), `/nodes`, `/alerts`, `/analytics`.

Only **flood risk is scored by the trained ML model** (`AI MODEL ACTIVE`);
fire/air/industrial/landslide use rule/threshold engines and are labeled
`EDGE RULE ENGINE`, `THRESHOLD ANALYSIS`, `ANOMALY DETECTION`,
`GEO THRESHOLDS` everywhere. Demo telemetry carries `DEMO`/`SIMULATION`
badges. Pilot nodes: JH-FLD-001/002 (Subarnarekha & Kharkai), JH-IND-001
(Adityapur estate), JH-AIR-001 (Sakchi), JH-FIRE-001 + JH-LSL-001 (Dalma
hills). The flood nodes sit at the real CWC gauge location (datum 111.0 m).

The platform is hardware-ready: nodes can POST full sensor frames to
`POST /v1/ingest/telemetry` (validated, hazard-routed; flood goes through the
real model) — see CONTRACTS.md §6 and /architecture. No hardware needed for
the demo.

## 2. Demo scenarios

All four scenarios live in the **Simulation** panel at the bottom of the
dashboard. Each injects one week of realistic hourly CWC gauge telemetry
(Jamshedpur gauge, Subarnarekha river) and **scores it with the live ML
model** — the risk level on screen is the model's own response, never a
preset. Deep links (great for rehearsal): `/dashboard?scenario=critical`.

| Button | What the audience sees | Model response (validated) |
|---|---|---|
| **NORMAL** | Stable gauge ≈ 115.3 m, drizzle. Local assessment LOW. | risk 0.01 · **LOW** |
| **WATCH** | Rain burst building, gauge climbing to 116.5 m. | risk 0.27 · **MEDIUM (MODERATE)** |
| **HIGH RISK** | Sustained heavy rain, river rising ≈ 0.3 m/h. | risk 0.62 · **HIGH** |
| **CRITICAL** | Extreme event, gauge above the trained flood threshold. | risk 0.71 · **CRITICAL** |

For each scenario, narrate: (1) the trend charts react, (2) the telemetry
cards update, (3) the **AI prediction · ML model** panel shows the real
probability, band, model version and scored-at time, (4) an alert with the
model's level/score appears and the map marker moves to the gauge. Click
**Reset to live** to return to the live/mock feed.

The scenarios are hydrologically grounded: gauge datum 111.0 m, trained flood
threshold θ = 5.54 m above gauge zero, observed 2021–2025 stage range 0–17.6 m
— the critical scenario peaks at 7.15 m, well inside the record envelope.
Validation script: `python frontend/scripts/validate_scenarios.py` (requires
the backend running).

## 3. Recommended SIH demo flow (≈ 7 minutes)

1. **Problem (30 s).** Flood forecasting in the Subarnarekha basin; CWC data
   exists but decision-makers need ranked, per-station exceedance risk with
   hours of lead time.
2. **Open dashboard (1 min).** Point at the hazard map, node network,
   MODEL STATUS chip — "the model backend is live right now."
3. **NORMAL → WATCH (2 min).** Show the gauge climbing; explain θ (trained
   per-station threshold) and the 6-hour horizon. Highlight the honest
   labelling: *uncalibrated score — risk indicator, not a calibrated
   probability*.
4. **HIGH RISK → CRITICAL (2 min).** The headline moment: score and band rise
   through the model, an alert fires with a 24 h-classified lead time
   narrative. Mention median detection lead: **24 hours** on historical events.
5. **Engineering story (1 min).** 831k rows of real CWC data, causal features
   only, forward-chaining validation, ONNX edge export, degraded-mode API.
6. **Limitations (30 s).** Say them before the judges ask (below) — it earns
   credibility.

## 4. Expected judge questions

**"Is this real ML or rule-based?"** — The score comes from a trained
sklearn GradientBoosting (150 trees, 34 causal features) trained on 831k
labelled hours of real CWC telemetry; validation PR-AUC 0.63, recall 0.93 on
the 2025 hold-out year. The dashboard also shows a small rule-based local
assessment for offline resilience — the two are labelled separately.

**"What exactly does the score mean?"** — P(stage at t+6 h ≥ the station's
trained flood threshold). Bands (LOW/MEDIUM/HIGH/CRITICAL) are operational
cut-offs over that score, anchored at the model's trained alert threshold
τ = 0.047; the score itself is not a calibrated probability.

**"Why per-station thresholds?"** — Gauges differ in datum and regime
(Jamshedpur θ = 5.54 m vs Adityapur θ = 46.29 m). Training pooled stations
with per-station labelling; unknown stations are flagged INDICATIVE instead
of faking confidence.

**"What data did you train on?"** — Public CWC hourly river-level and rain
gauge CSVs (2021–2025, Subarnarekha & Burhabalang basins, 22 stations).
Audit trail: `ml/DATA_AUDIT.md`, `ml/reports/`. No synthetic rows in
training; no random splits; no future information in features.

**"What if the model is wrong / model server dies?"** — Dashboard degrades
gracefully: local assessment continues, MODEL STATUS flips to offline, no
fake predictions are shown. The API itself starts in a degraded 503 mode if
artifacts are missing.

**"Why 6 hours?"** — Operationally useful action window for district
administration, and matches the label horizon used in training (the model's
24 h median detection lead comes from sustained pre-event features).

**"How would you deploy?"** — FastAPI service behind nginx, model artifacts
versioned by hash; the ONNX export targets on-prem edge boxes for
connectivity-poor districts. Frontend is a static Next.js build.

## 5. Technical explanation of the ML model

- **Task.** Binary classification: exceedance of the station flood threshold
  within 6 h. Labels: `stage(t+6h) ≥ θ_station`, θ = per-station P98 of the
  training period (≈ top-2% of observed stage = flood-like levels).
- **Features (34, all causal).** Stage lags (1/3/6/24 h), deltas (1/3/6 h),
  rolling mean/std/max/min (6–168 h), 168 h baseline deviation, 30-day range
  position, rainfall sums (1–48 h) / maxima / intensity / acceleration, a
  sensor-gap counter, calendar terms. Missing rainfall is never interpolated
  — a gap-count feature exposes it instead.
- **Model.** GradientBoostingClassifier: 150 trees, depth 3, lr 0.08,
  log-loss. Chosen by time-ordered cross-validation against RandomForest,
  XGBoost, LightGBM, logistic regression (`ml/reports/model_comparison.md`);
  v2 trades a little precision for a 10× recall improvement over v1
  (FN 26→510 while detecting 467/475 event blocks).
- **Validation.** Final test = full 2025 year (179,020 rows, strictly after
  training data): accuracy 0.601, precision 0.496, recall 0.925, F1 0.646,
  ROC-AUC 0.801, PR-AUC 0.629. Stress tests in `ml/VALIDATION_REPORT.md`.
- **Serving.** Artifacts bundle (pipeline + preprocessor state dict +
  thresholds) loaded once by the FastAPI service; inference is <1 ms per
  1k rows. Station registry merges datum/coordinates so absolute gauge
  readings are converted to stage server-side.

## 6. Limitations & future improvements

1. **Uncalibrated probabilities** — scores are ranked risk indicators;
   isotonic/Platt calibration per station is the next step.
2. **Weak pool-wide precision (0.50)** — recall is prioritized; alert
   fatigue mitigation needs per-station calibration and cost-sensitive
   thresholds.
3. **No discharge feature at inference** — zero CWC discharge gauges overlap
   the WL stations; rainfall + stage only. Adding discharge would sharpen
   routing.
4. **7 of 22 stations labelled** — others serve metadata/INDICATIVE scoring;
   more clean training windows will expand coverage.
5. **Single-basin scope** — the pipeline generalizes, but thresholds must be
   re-derived per basin.
6. **Demo telemetry is synthetic** — scenario *shapes* are realistic
   hydrographs, but live ingestion from the CWC API is the production path.
7. **LLM narrative is optional and mocked by default** — `EVALUATION_MODE`
   switches between mock and a real server-side provider.
