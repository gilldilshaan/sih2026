# SentinelGrid ML — Flood Stage-Exceedance Model (Pilot Milestone)

Edge-AI flood-risk model trained on **real CWC (Central Water Commission) telemetry**
— hourly river water level, hourly rainfall, hourly discharge — for the
**Subernarekha basin pilot** (22 stations, Jharkhand / Odisha / West Bengal,
2021-01-01 → 2025-12-31).

> **What this model is:** P(stage above gauge zero exceeds a station-specific
> threshold at **t + 6 h**), estimated from causal hourly features.
> **What it is not:** an official flood label, a calibrated probability, or an
> LLM. The LLM layer (see `frontend/src/lib/evaluation/`) only *explains*
> results; this model does the predicting.

---

## Architecture position

```
CWC sensors ──▶ hourly telemetry ──▶ this pipeline (train, offline)
                                        │
                                        ▼
                          artifacts/model.pkl + model.onnx
                                        │
                            src/inference/predict.py   ← offline edge inference
                                        │
                          {hazard: FLOOD, risk_score, severity}
                                        │
                          backend / LLM explanation / dashboard
```

## Repository layout

```
ml/
├── configs/config.json        ← pilot basin, rainfall states, split dates, label params
├── data/raw/*                 ← junctions to the raw datasets (read-only)
├── src/
│   ├── ingestion/             inventory.py · loaders.py · relationships.py
│   ├── preprocessing/         quality.py
│   ├── features/              build.py (causal features + catalog) · dataset.py (fusion)
│   ├── labeling/              threshold.py (train-only, station-specific)
│   ├── models/                train.py · export.py (pkl + ONNX)
│   ├── evaluation/            metrics.py · plots.py
│   ├── inference/             predict.py (InferenceEngine)
│   └── utils/                 config.py · geo.py
├── train.py                   ← full pipeline: load → features → labels → split → train → select → export
├── evaluate.py                ← single final test-set evaluation
├── predict.py                 ← edge inference CLI (--demo / --input sample.json)
├── tests/                     ← pytest: causality, labels, split, quality, inference
├── reports/                   ← generated Markdown reports + figures
└── artifacts/                 ← model.pkl · model.onnx · model_metadata.json · station_thresholds.csv · training_dataset.parquet
```

## Datasets (all real, read in place via `data/raw/` junctions)

| Dataset | Coverage | Role |
| --- | --- | --- |
| `rwl_tel_hr_cwc_003_2021_2025.csv` | Subernarekha basin, 22 stations, hourly, 2021–2025 | **water level → stage → label basis** |
| `rainfall_tel_hr_cwc_{jh,od,wb}_2021_2025.csv` | state rain gauges (129 gauges) | rainfall features (22/22 WL stations matched by gauge name) |
| `river_discharge_tele_hr_cwc_{od,wb}_1970_2025.csv` | state discharge | **no station-name overlap with this basin → dropped (all-NaN)** |
| `RF25_ind*_rfp25.nc` | 0.25° daily all-India grids | audited; reserved for a lag-1-day spatial extension |
| `DL_FIRE_*` (VIIRS) | India active-fire detections 2021→ | future fire milestone (audited, not used for flood) |
| AQI snapshot, POWER point weather | single snapshot / single point | audit-only |

## Reproduce

```bash
cd ml
python -m venv .venv && .venv/Scripts/python -m pip install -r requirements.txt

python -m src.ingestion.inventory        # data_inventory.md + schema_summary.csv
python -m src.ingestion.relationships    # dataset_relationships.md
.venv/Scripts/python -m pytest tests -q  # 11 tests
.venv/Scripts/python train.py            # full pipeline → artifacts + reports
.venv/Scripts/python evaluate.py         # single final test-set evaluation
python predict.py --demo                 # offline edge inference
```

## Results (validation-selected, single test run)

Selected model: **RandomForest** (300 trees, balanced subsample), threshold
**0.018** chosen on validation by F2 (recall-weighted). Test year 2025:

| Metric | Value |
| --- | --- |
| Recall | **0.996** (26 missed event-rows of 7,703) |
| Precision | 0.491 |
| F1 | 0.658 |
| PR-AUC | 0.581 |
| Event blocks detected | 474 / 475 |
| Median detection lead time | **24 h** |
| Model size | 37 MB pickle (300 trees) · 18.5 MB ONNX · parity max Δ 1.5e-07 |

Full details: `reports/final_test_evaluation.md`, `reports/model_comparison.md`.

## Label strategy (honest)

The CWC exports contain **no official warning/danger levels**. The label is a
station-specific **stage exceedance proxy**:

```
stage = water level − RL_of_zeroGauge      (height above gauge zero)
θ_station = P98(stage) on TRAIN period only
label(t) = 1 ⇔ stage(t + 6h) ≥ θ_station
```

Stations are eligible only with ≥ 2,000 training rows and stage std ≥ 0.30 m
(5 stations excluded for suspected gauge-datum mismatch — documented in
`reports/labeling_strategy.md`). When official CWC danger levels are obtained,
`src/labeling/threshold.py` is the single file to change.

## Known limitations

1. **Proxy labels** — exceedance of a station-specific quantile is not an
   official flood/inundation label.
2. **No discharge features in the pilot** — Subernarekha WL station names do
   not appear in the discharge exports (all-NaN columns dropped; ablation
   A–E therefore collapses to rainfall + water level + temporal).
3. **Station generalization** — 10 of 22 stations came online after 2023 and
   are label-less (no training threshold); the model is validated on the
   12 eligible stations only.
4. **Scores are not calibrated probabilities** — see the reliability diagram
   before interpreting `risk_score` as P(flood).
5. Discharge, RF25 and FIRMS datasets are audited and junctioned but not
   feature-active in this milestone (documented extension paths).

## Edge deployment

`predict.py` runs fully offline (no network, no LLM). Pickle artifact 37 MB (300 trees; reduce rf_estimators to shrink),
ONNX artifact 18.5 MB exported with 1.5e-07 max prediction deviation. Suitable for
ONNX artifact exported with 1.5e-07 max prediction deviation. Suitable for
Raspberry Pi / x86 edge boxes / Jetson (CPU). ESP32-class MCUs would need a
transpiled tree ensemble — not claimed here.
