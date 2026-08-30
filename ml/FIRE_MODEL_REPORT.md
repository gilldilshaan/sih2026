# Fire Intelligence Module — Dataset Audit, Model & Honest Evaluation

*2026-08-29 · adds a SECOND trained model (fire susceptibility) alongside the
flood model. The node-level fire rule engine is untouched and remains the
real-time path.*

---

## 1. Dataset audit (NASA FIRMS VIIRS, filtered to the Jharkhand pilot bbox
≈ 21.95–25.35 N / 83.30–87.95 E)

| Source | Span | All-India rows | Jharkhand rows | Vegetation fires (`type=0`) |
|---|---|---|---|---|
| `fire_archive_SV-C2_794276.csv` (S-NPP) | 2021-01-08 → 2026-04 | 3,540,389 | 385,399 | 217,884 |
| `fire_archive_J1V-C2_794274.csv` (NOAA-20) | 2021-01-08 → 2026-05 | 3,715,337 | 401,975 | 227,670 |
| `fire_nrt_*` (NRT tails) | 2024-01-17 → 2026-08 | 1,759,722 | 175,365 | (no `type` col → excluded from training) |

Fields: lat/lon, `acq_date`, `acq_time`, brightness, `frp`, confidence
(n/l/h), day/night, `type` (0 = vegetation fire, 2 = static/industrial source,
3 = other). Spatial resolution 375 m; temporal resolution ≈ 2 overpasses/satellite/day.

**Key audit findings**

- 5 complete fire seasons (2021–2025) over the pilot state; 445k vegetation-fire
  records across two independent satellites (unioned).
- Strong, learnable seasonality: March (~105k) and April (~85k) dominate;
  monsoon Jul–Sep is near-zero (~1% of annual detections).
- Quality: no duplicate (lat, lon, date) keys within a source; confidence is
  mostly `n` (nominal) — all confidences kept (documented).
- **Missing negatives:** FIRMS provides positives only. Non-detection is not
  proof of absence (overpass sampling, cloud cover, sub-pixel fires). Handled
  by the standard background-sampling convention: every (cell, day) without a
  detection is a negative — with the explicit caveat that the model is an
  **occurrence/susceptibility classifier, not a perfect fire detector**.
- **What this data cannot support:** real-time hotspot detection (the satellite
  is the ground truth, not an input), sub-daily fire behaviour, and fire-weather
  nowcasting (no daily temperature/RH/vegetation fields in-repo).

## 2. ML problem definition (no overclaiming)

> Binary classification per (0.1° grid cell, calendar day) over the Jharkhand
> pilot bbox: **P(≥1 VIIRS vegetation-fire detection in the cell today)**.

Chosen over the alternatives because:
- *occurrence prediction* — supported (positives + constructed negatives + causal features);
- *hotspot detection* — NOT claimed (that is the satellite's own function);
- *fire-weather nowcasting* — NOT claimed (no daily temp/RH fields available);
- *anomaly detection* — not the right frame for a well-characterised annual cycle.

## 3. Training methodology

- Grid: 0.1° (~11 km) cells → 1,645 cells × 1,826 days = **2,992,255 rows**,
  **116,491 positives (3.89 %)**.
- Features (all strictly causal): month/doy sin-cos, cell lat/lon, `rain_7d`,
  `rain_30d`, `dry_spell` (days since >1 mm) — rainfall from the **real CWC
  gauge network** (129 gauges, nearest-gauge assignment per cell, hourly → daily).
- Model: sklearn `HistGradientBoostingClassifier` (300 iters, lr 0.08, L2 1.0).
- Split: **train 2021–2023 (1,789,760 rows / 73,547 pos) · val 2024 (602,070 /
  19,464) · test 2025 (600,425 / 23,480)** — chronological, no shuffling, no
  leakage (rain features end the day before prediction in the causal window
  semantics; the predicted day's own rain is not an input).

## 4. Validation & metrics (single final run on 2025)

Operating threshold 0.14 chosen on validation by F1.

| Metric | Fire model | Month-climatology baseline | Seasonal rule (Feb–May) |
|---|---|---|---|
| PR-AUC | **0.281** | 0.115 | — |
| ROC-AUC | **0.900** | 0.788 | — |
| Precision @ τ | **0.256** | — | 0.076 |
| Recall @ τ | 0.523 | — | **0.636** |
| F1 @ τ | **0.343** | — | 0.135 |
| Recall in top-5 % of cells-days | 0.300 | — | — |

Confusion matrix (2025, 600,425 cell-days, 23,480 positive): TP 12,290 ·
FP 35,804 · FN 11,190 · TN 541,141.

**Honest reading:** ROC-AUC 0.90 = strong ranking of risky cell-days; PR-AUC
0.28 vs 0.115 climatology = the model adds ~2.4× precision power beyond pure
seasonality. Precision is inherently modest — daily fire occurrence at 11 km
granularity is genuinely hard from seasonality + rainfall alone (no vegetation,
no human-ignition, no fire-weather fields). At 3.9 % prevalence, 0.256 precision
means 1-in-4 flagged cell-days sees a satellite-detected fire, vs 1-in-13 for
the calendar rule. That is a real, quantified improvement — not a headline
number.

## 5. Integration changes (additive only)

- **ML side:** `ml/src/fire/dataset.py`, `ml/train_fire.py`;
  artifacts `fire_model.joblib`, `fire_zone_susceptibility.json`
  (per-zone day-of-year susceptibility under climatological rainfall),
  `fire_metrics.json`. Flood pipeline untouched (`train.py`, flood artifacts).
- **Backend:** `GET /v1/fire/susceptibility` (`app/fire.py`, additive router) —
  serves per-zone 1–30-day susceptibility with bands relative to the observed
  base rate (3.9 %), engine label `FIRE_SUSCEPTIBILITY_MODEL`, and an explicit
  "not real-time" note. No existing endpoint changed.
- **Frontend:** `/architecture` matrix updated (fire row + a `FIRE
  SUSCEPTIBILITY ML (beta)` entry under "What is real today"). The dashboard
  fire node stays labeled `EDGE RULE ENGINE` — real-time thresholds remain the
  operational path; the ML layer is seasonal intelligence.
- **Tests:** `backend/test_fire.py` — 12 checks (labels, bands, bounds,
  zone presence, validation errors, flood `/health` unaffected).

## 6. Limitations (all stated up front)

1. **Occurrence ≠ detection.** The model ranks *when/where fires are likely*;
   actual detection is satellite + node rules.
2. **Climatological rainfall in serving.** The API's curves use average rain
   for the calendar day, not live weather — day-scale modulation is in the
   model but the served curve is the seasonal expectation.
3. **No vegetation / land-cover / human-ignition features** (not in repo) —
   the largest single accuracy lever left on the table.
4. **Label noise from overpass sampling** — under-detection of small/clouded
   fires biases negatives near positives; standard for FIRMS-based studies.
5. Precision is modest at daily/11-km granularity (0.26); the product claim is
   *ranking*, with bands tuned to the observed base rate.
6. Node telemetry for fire is demo data — no fusion between node sensors and
   the fire model yet (that requires real sensor hardware).

## 7. Recommendation for SIH presentation

Present fire as a **two-layer intelligence story** (stronger than either alone):
- **Seasonal layer (trained ML, this work):** "which zones and weeks carry
  elevated fire-occurrence probability" — PR-AUC 0.28 / ROC-AUC 0.90 on a
  2025 hold-out, 2.4× the climatology baseline, 3.4× the precision of a
  calendar rule at the same recall class.
- **Real-time layer (rule engine, unchanged):** node thresholds for live watch.

Suggested one-liner: *"Flood: real-time trained model. Fire: seasonal
susceptibility model trained on 445,000 satellite hotspots + real-time node
rules — each layer labeled with exactly what it is."*
