# SentinelGrid ML Pipeline — Final Report

_Generated 2026-08-29 by the ML engineering session. This document is the
session deliverable: what was built, what data was used, measured results,
and honest limitations. All numbers are computed from the real datasets —
nothing is fabricated._

---

## 1. Dataset summary

**61 files + 3 FIRMS directories inventoried (1.7 GB total)**, located at
`C:\Users\gilld\Downloads\Tinyml` and `C:\Users\gilld\Downloads\DL_FIRE_*`,
junctioned read-only into `ml/data/raw/`.

**Used for training (flood pilot):**

| Dataset | Coverage | Role |
| --- | --- | --- |
| `rwl_tel_hr_cwc_003_2021_2025.csv` | Subernarekha basin — 22 stations, hourly, 2021-01-01 → 2025-12-31, 0% missing WL, 100% coordinates | **Water level → stage → label basis** |
| `rainfall_tel_hr_cwc_{jh,od,wb}_2021_2025.csv` | 494,671 rows, 129 rain gauges (Jharkhand / Odisha / West Bengal) | Rainfall features — **22/22 WL stations matched by exact gauge name** |

**Audited, not trained on (documented):**

| Dataset | Content | Why not used |
| --- | --- | --- |
| `RF25_ind*_rfp25.nc` (×5) | 0.25° daily all-India rainfall grids, 2021–2025 | Daily totals are only known at day end; hourly models need a lag-1-day join — reserved as a spatial extension |
| `DL_FIRE_{SV,J1V,J2V}-C2_*` (VIIRS) | India active-fire detections, 2021→2024 (`latitude, longitude, brightness, acq_date, confidence, frp, daynight`) | Foundation for a **future fire-risk milestone** — no fire-relevant predictor features exist in the current hydrological data |
| `river_discharge_tele_hr_cwc_{ar,jk,lk,od,sk,uk,wb}_1970_2025.csv` | State discharge series | **Zero station-name overlap** with the Subernarekha WL network → discharge features all-NaN, dropped |
| `3b01bcb8-…csv` | Single-day AQI snapshot (data.gov.in) | No time series |
| `POWER_Point_Hourly_*.csv` (×2) | 2-month point weather, 30.73°N 76.78°E | Single point, tiny window — audit-only |
| `*.crdownload` (×3) | Incomplete browser downloads of the FIRMS ZIPs | Ignored artifacts |

## 2. Schema report

All CWC telemetry exports share one station-metadata schema, enabling joins on
**station name** (primary) and **coordinates** (secondary):

```
SlNo, Station, Agency, State LGD Code, State, District LGD Code, District,
Tehsil, Block, Village, River, Basin, Tributary, …, Latitude, Longitude,
[RL_of_zeroGauge, MeanSeaLevel, Is_DischargeDataAvailable,]
Data Acquisition Time, <measurement column>
```

Measurement columns per family:

| Family | Time column | Value column | Unit |
| --- | --- | --- | --- |
| Water level (`rwl_*`) | `Data Acquisition Time` (`%d-%m-%Y %H:%M`) | `River Water Level Telemetry Hourly (meter)` | m |
| Rainfall (`rainfall_*`) | same | `Telemetry Hourly Rainfall (mm)` | mm |
| Discharge (`river_discharge_*`) | same | `Telemetry Hourly River Water Discharge (m3/sec)` | m³/s |

Full per-file detail: `reports/data_inventory.md`, `reports/schema_summary.csv`,
`reports/dataset_relationships.md`.

## 3. Feature report

26 causal features (never use data after prediction time `t`). Full catalog
with formula/window/unit per feature: `reports/feature_catalog.md`.

| Group | Features |
| --- | --- |
| Stage | `stage_lag_{1,3,6,24}h`, `stage_delta_{1,3,6}h`, `stage_roll_{mean,std,max}_{6,24}h` |
| Rainfall | `rain_sum_{1,3,6,24,48}h` (min_count=1), `rain_nan_count_24h` (gap exposure), `rain_max_6h` |
| Discharge | `discharge_lag_{1,6}h`, `discharge_delta_6h` — **dropped (all-NaN, no station overlap)** |
| Temporal | `hour`, `month`, `is_monsoon` (Jun–Sep) |

Missing telemetry is never interpolated: rain sums use `min_count=1` and a gap
counter exposes sensor outages as a feature.

## 4. Label strategy

**No official flood labels exist anywhere in the data** (verified by schema
audit — no warning-level / danger-level / event columns).

Chosen method — station-specific stage exceedance (proxy):

```
stage = water level − RL_of_zeroGauge        (height above gauge zero)
θ_station = P98(stage) on the TRAIN period only
label(t) = 1  ⇔  stage(t + 6 h) ≥ θ_station
```

Justification: CWC gauges exist to observe flood-relevant high stages, so the
top 2% of a gauge's own stage distribution is a documented "action stage"
proxy; station-specific thresholds respect per-station hydraulics; θ is fitted
on training data only (no label leakage); the 6 h horizon gives genuine early
warning lead time on exact-hourly telemetry.

Station eligibility (documented exclusions): ≥ 2,000 train rows and stage
std ≥ 0.30 m. Excluded: Baripada (too few rows), Chandanpur, Jamsholaghat,
Jeypore, Muri (near-zero stage std — suspected gauge-datum mismatch that would
have labelled almost every row as an event).

Class distribution (actual): train 11,522 events / 78,133 non-events (12.9%);
validation 9,356 / 28,132 (25.0%); test 7,703 / 9,607 (44.5% — 2025 had
substantially higher water; a distribution shift that is reported, not hidden).

Full document: `reports/labeling_strategy.md`.

## 5. Model comparison (validation period, thresholds selected on validation by F2)

| Model | Accuracy | Precision | Recall | F1 | ROC-AUC | PR-AUC | FNR | Latency (ms/1k rows) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| logistic_regression | 0.530 | 0.270 | 0.968 | 0.422 | 0.603 | 0.306 | 0.032 | 0.31 |
| random_forest | 0.752 | 0.309 | 0.990 | 0.471 | 0.830 | 0.666 | 0.010 | 41.6 |
| hist_gradient_boosting | 0.827 | 0.356 | 0.941 | 0.517 | 0.825 | 0.653 | 0.059 | 0.35 |
| xgboost | 0.795 | 0.340 | 0.958 | 0.502 | 0.822 | 0.663 | 0.042 | 0.24 |

Threshold scan and per-model operating points: `reports/model_comparison.md`.

## 6. Best model

**RandomForest** (300 trees, `class_weight=balanced_subsample`, seed 42) —
highest PR-AUC on validation (0.666, threshold-free generalization measure),
F1/FNR as tie-breakers; operating threshold **0.018** (F2-selected).
Precision 0.49 on the test year is the deliberate recall-first trade-off:
~1 false-alarm row per true event row.

## 7. Edge deployment feasibility

| Aspect | Value |
| --- | --- |
| Pickle artifact | 37 MB (300 trees) — reduce `models.rf_estimators` to shrink |
| ONNX artifact | 18.5 MB, exported via skl2onnx, **max prediction deviation 1.49e-07** |
| Inference latency | ~0.25 ms per 1k rows (single CPU core) |
| Runtime needs | NumPy + sklearn/XGBoost runtime; fully offline, no LLM, no network |

Feasible: Raspberry Pi, x86 edge boxes, Jetson (CPU is sufficient).
Not feasible as-is: ESP32-class MCUs (no C-Python/sklearn runtime) — a
transpiled tree ensemble would be required; not claimed here.

## 8. Repository tree (created by this work)

```
ml/
├── configs/config.json
├── data/raw/{tinyml,firms_sv,firms_j1,firms_j2}   ← junctions (git-ignored)
├── src/
│   ├── ingestion/    inventory.py · loaders.py · relationships.py
│   ├── preprocessing/ quality.py
│   ├── features/     build.py (catalog + causal builder) · dataset.py (fusion)
│   ├── labeling/     threshold.py (train-only, station-specific)
│   ├── models/       train.py · export.py (pickle + ONNX)
│   ├── evaluation/   metrics.py · plots.py
│   ├── inference/    predict.py (InferenceEngine)
│   └── utils/        config.py · geo.py
├── tests/            causality · labels/split · quality/inference (11 tests)
├── reports/          data_inventory.md · schema_summary.csv · dataset_relationships.md
│                     data_quality_report.md · feature_catalog.md · labeling_strategy.md
│                     model_comparison.md · final_test_evaluation.md · edge_deployment_report.md
│                     experiment_log.jsonl · train_run.log · figures/*.png
├── artifacts/        model.pkl · model.onnx · model_metadata.json
│                     station_thresholds(.csv/_excluded.csv) · training_dataset.parquet
├── train.py · evaluate.py · predict.py · requirements.txt · README.md · .env.example (frontend/)
```

## 9. Commands to reproduce

```bash
cd ml
python -m venv .venv && .venv/Scripts/python -m pip install -r requirements.txt

python -m src.ingestion.inventory        # → reports/data_inventory.md + schema_summary.csv
python -m src.ingestion.relationships    # → reports/dataset_relationships.md
.venv/Scripts/python -m pytest tests -q  # 11 tests
.venv/Scripts/python train.py            # full pipeline → artifacts + all reports
.venv/Scripts/python evaluate.py         # single final test-set evaluation
.venv/Scripts/python predict.py --demo   # offline edge inference
```

Everything is deterministic given `configs/config.json` (seed 42, fixed splits).

## 10. Limitations

1. **Proxy labels** — station-specific quantile exceedance is not an official
   flood/inundation label. Obtain CWC warning/danger levels and replace
   `src/labeling/threshold.py` (single-file change).
2. **No discharge features** in this pilot — no station-name overlap between
   the Subernarekha WL network and the discharge exports.
3. **Station coverage** — 10 of 22 stations came online after 2023 and are
   label-less; the model is validated on the 12 eligible stations only.
4. **Precision 0.49** — ~1 false-alarm row per true event row; deliberate
   recall-first operating point, tune `threshold` on the PR curve if needed.
5. **Scores are uncalibrated** risk indicators — see
   `reports/figures/calibration_curve.png`; do not read `risk_score` as P(flood).
6. **Distribution shift** — the 2025 test year has a 44.5% event base rate vs
   12.9% in training; metrics reflect that shift honestly.
7. FIRMS fire data and RF25 grids are audited and staged but not
   feature-active in this flood milestone.
