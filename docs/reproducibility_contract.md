# Reproducibility Contract

Engineering contract for the flood stage-exceedance ML pipeline. This document
defines the exact, currently-released behavior that future developers must
preserve. It is written from the repository artifacts and code, not from README
claims.

---

## 1. Model Identity

Source of truth: `ml/artifacts/model.joblib`, `ml/artifacts/model_metadata.json`,
`esp32/src/flood_model_params.h`.

| Attribute | Value |
| --- | --- |
| name | `gradient_boosting` |
| version | `flood-stage-exceedance-v2.0` |
| algorithm | `sklearn.ensemble.GradientBoostingClassifier` (loss `log_loss`) |
| estimators | 150 (`FLD_N_TREES = 150`) |
| max depth | 3 (`FLD_NODES_TREE = 15`, full binary tree) |
| learning rate | 0.08 (`FLD_LEARNING_RATE = 0.080000000000000002`) |
| subsample | 1.0 |
| min samples split / leaf | 2 / 1 |
| random state | 42 |
| ccp alpha | 0.0 |
| prediction horizon | 6 hours (`t + 6h`) |

The exact feature ordering and count are `ml/artifacts/feature_names.json`
(34 features, see §3).

---

## 2. Target Definition

The model predicts

```
P(stage(t + 6h) >= station-specific threshold)
```

i.e. the probability that the stage at the station will reach or exceed its
label threshold 6 hours after the feature timestamp `t`. All features are
causal (computed from data at or before `t` only).

- **stage** = `water_level − gauge_zero` (station-specific vertical datum;
  `gauge_datum_m` in `backend/app/station_registry.json`). The model operates
  in stage space, not absolute water level.
- **station-specific threshold** (θ): per-station exceedance bound. Per
  `model_metadata.json` `label_strategy`: "station-specific stage (WL − gauge
  zero) exceedance at t+6h; θ = P98 of train-period stages per station".
  Station label thresholds are persisted in
  `ml/artifacts/station_thresholds.csv` and
  `backend/app/station_registry.json` (`label_threshold_m`).
- **temporal split** (authoritative `train_dates` in `model_metadata.json`):
  train 2021-01-01 → 2023-12-31 (471756 feature rows), validation 2024-01-01 →
  2024-12-31 (180535), test 2025-01-01 → 2025-12-31 (179020). The model matrix
  actually trained on is reported as `training_rows = 89655`.

---

## 3. Exact Feature Contract

Final model input dimension is **34** (`length: 34` in `feature_names.json`,
`FLD_N_FEATURES = 34`, model pipeline expects 34 columns). Exact order:

**Stage / water-level (18):**

1. `stage_lag_1h`
2. `stage_lag_3h`
3. `stage_lag_6h`
4. `stage_lag_24h`
5. `stage_delta_1h`
6. `stage_delta_3h`
7. `stage_delta_6h`
8. `stage_roll_mean_6h`
9. `stage_roll_std_6h`
10. `stage_roll_max_6h`
11. `stage_roll_mean_24h`
12. `stage_roll_std_24h`
13. `stage_roll_max_24h`
14. `stage_roll_min_6h`
15. `stage_roll_min_24h`
16. `stage_roll_mean_168h`
17. `stage_baseline_dev_168h`
18. `stage_range_pos_720h`

**Rainfall (11):**

19. `rain_sum_1h`
20. `rain_sum_3h`
21. `rain_sum_6h`
22. `rain_sum_12h`
23. `rain_sum_24h`
24. `rain_sum_48h`
25. `rain_nan_count_24h`
26. `rain_max_6h`
27. `rain_max_3h`
28. `rain_mean_intensity_3h`
29. `rain_accel_3h`

**Temporal (5):**

30. `hour`
31. `dayofweek`
32. `month`
33. `season`
34. `is_monsoon`

**Discharge:** the broader catalog also defined three discharge features
(`discharge_lag_1h`, `discharge_lag_6h`, `discharge_delta_6h`). They are
**not part of the model** — they were all-NaN during training and dropped by
feature selection (see §5). `feature_names.json` (34) does not contain them;
the backend may still construct them transiently, but the preprocessor drops
them before prediction.

**Do not add** temperature, humidity, flow, or other sensor channels to this
contract unless a retrained artifact genuinely requires them.

---

## 4. Feature Engineering Semantics

All features are computed on a strict **hourly grid** (`resample("1h").mean()`,
no interpolation; gap hours stay missing). The prediction row is the latest grid
row at/before now.

Authoritative implementations:
- Training: `ml/src/features/build.py` → `build_features()`
- Backend inference: `backend/app/features.py` → `build_inference_features()`
- ESP32: `esp32/src/flood_features.c` → `fld_compute_features()`

Semantics (values from `build.py` / `features.py`; note `pandas` `.std()`
defaults to `ddof=1`):

| Group | Formula / window | min_periods |
| --- | --- | --- |
| `stage_lag_{1,3,6,24}h` | `stage(t − lag)` | — |
| `stage_delta_{1,3,6}h` | `stage(t) − stage(t − lag)` | — |
| `stage_roll_mean/std/max_{w}h`, `w ∈ {6,24}` | rolling `w` ending at `t` | `max(2, w//3)` → 6h: 2, 24h: 8 |
| `stage_roll_min_6h` | rolling min 6h | 2 |
| `stage_roll_min_24h` | rolling min 24h | 6 |
| `stage_roll_mean_168h` | 7-day baseline mean | 72 |
| `stage_baseline_dev_168h` | `stage(t) − stage_roll_mean_168h` | — |
| `stage_range_pos_720h` | `(stage − min_720h)/(max_720h − min_720h + 1e-9)` | 168 |
| `rain_sum_{h}h`, `h ∈ {1,3,6,12,24,48}` | `Σ rain(t−h+1 … t)` | 1 |
| `rain_nan_count_24h` | count of missing rain hours in last 24 | — |
| `rain_max_6h` / `rain_max_3h` | rolling max rain | 1 |
| `rain_mean_intensity_3h` | `rain_sum_3h / 3.0` | — |
| `rain_accel_3h` | `rain_sum_3h(t) − rain_sum_3h(t−3h)` | — |
| `hour`, `dayofweek`, `month` | clock of the grid row | — |
| `season` | `(month % 12) // 3` (0=DJF,1=MAM,2=JJA,3=SON) | — |
| `is_monsoon` | `1` if month ∈ {6,7,8,9} else `0` | — |

Other notes:
- Windowing is **rolling, not expanding**, and always **ends at `t`**.
- Rolling aggregations **skip NaN samples** when counting toward
  `min_periods` and exclude them from the aggregate; a window with fewer than
  `min_periods` valid samples is NaN. The C helpers in `flood_features.c`
  (`win_mean`, `win_std`, `win_max`, `win_min`) reproduce this exactly;
  `win_std` uses `ddof=1` (`valid − 1`).
- Temporal features derive from the **last grid row's own clock hour**, not
  from "now" (identical in `features.py` and `flood_features.c`).
- Training masks negative rainfall in QC (`ml/src/preprocessing/quality.py`),
  and `build.py` clips rain ≥ 0; production channels are expected to be
  non-negative before feature construction.

---

## 5. Missing Data / Preprocessing

Preprocessor: `FeaturePreprocessor` — training copy
`ml/src/models/preprocess.py`, backend copy `backend/app/preprocess.py`
(must stay behaviorally identical; the artifact pickles the training class).

- **Feature selection/drop**: columns that are all-NaN across the training
  matrix are dropped by `keep = ~np.all(np.isnan(X), axis=0)`. This is what
  removed the three discharge features. `dropped_names =
  ["discharge_lag_1h", "discharge_lag_6h", "discharge_delta_6h"]`.
- **Medians**: for kept columns, `np.nanmedian` over training rows; any NaN
  median is replaced with 0. Medians are baked into
  `esp32/src/flood_model_params.h` (`FLD_FEATURE_MEDIANS`) by the transpiler
  and into the backend via `preprocessor_state`.
- **Inference imputation**: any NaN feature is replaced with its
  training-derived median before scoring. No scaling / standardization is
  applied (tree model).
- **Insufficient history**: short windows produce NaN features → median fill.
  This is a well-defined fallback, not a fabricated reading.
- **Never fabricate sensor values**: missing *rainfall* or *stage* is
  represented as missing (NaN → median). The ml-side `InferenceEngine`
  (`ml/src/inference/predict.py`) rejects absent/non-finite features with
  `InferenceInputError` rather than inventing them. Do not silently inject
  synthetic rainfall/stage data into the pipeline.

---

## 6. Decision Contract

The event decision threshold and the severity bands are **different
thresholds** and serve different purposes.

**MODEL EVENT DECISION** (alert trigger; "is the model's own event class fired"):

```
probability >= 0.047080098731950626  → HIGH_WATER_EVENT
otherwise                            → NO_HIGH_WATER_EVENT
```

Representations: backend `prediction` field; ESP32 `flood_model_event()`
(0/1); ml engine `alert_triggered` (bool).

**RISK SEVERITY** (operational presentation bands; backend
`app/predictor.py score()`, ESP32 `flood_model_risk_level()`, ml
`severity_band()`):

```
LOW:        p <  0.09416019746390             (i.e. p < 2 × decision_threshold)
MEDIUM:     0.09416019746390 <= p < 0.35
HIGH:       0.35 <= p < 0.70
CRITICAL:   p >= 0.70
```

The MEDIUM floor is computed in code as `2 × decision_threshold =
0.09416019746390125…`. Prose such as "0.094" is shorthand; **there is no
literal 0.094 constant in the code**. The boundary-lock test (§8) pins the
true `2*tau` value.

Note: for stations without a trained label threshold the backend reports
`risk_level = "INDICATIVE"` instead of a severity band (see `predictor.py`).

---

## 7. Python ↔ C Parity Contract

Same feature pipeline and model deployed as pure C on the ESP32
(`esp32/src/flood_features.c`, `flood_model.c`, `flood_model_data.c`,
`flood_model_params.h`). The parity harness
`ml/esp32_parity_test.py` + `esp32/test/parity_test.c` compares the C build
against the Python reference (`backend/app/features.py` + `model.joblib`).

**Current validation results** (host MinGW gcc, `-O2`; validation results,
**not** universal performance guarantees):

| Metric | Result |
| --- | --- |
| Max feature difference (Python vs C) | 5.0e-05 |
| Max probability difference (Python vs C) | 1.6e-07 (bench1), 7.4e-08 (bench2) |
| Risk mismatches | 0 |
| C inference latency (host) | ≈0.7–1.3 µs / inference (measured; runs 0.70 µs and 1.33 µs in different runs) |

Purpose: detect drift between Python and C inference. Any change to feature
ordering, feature formulas, preprocessing/medians, tree parameters, thresholds,
the model artifact, or numerical behavior **must** re-run this parity
validation and keep the reported deltas ≤ the current tolerances
(`TOLE_F = 1e-3`, `TOLE_P = 1e-4` in the harness).

---

## 8. Golden / Boundary Tests

| Test | Location | Protects against |
| --- | --- | --- |
| Risk + event boundary lock | `ml/tests/test_risk_contract.py` | Thresh change (0.0470800987…), band floors (2τ, 0.35, 0.70), inclusivity, event-vs-severity split, literal-0.094 substitution |
| Parity harness wrapper | `ml/tests/test_esp32_parity.py` | Python↔C feature/model drift; C not building |
| Parity driver | `ml/esp32_parity_test.py` (bench 1–3) | Feature-level, probability-level, and risk-level parity; C latency |
| Existing ml suite | `ml/tests/test_*.py` | Feature causality, v2 feature set, quality cleaning, label/split logic, inference interface |

There is no separate "golden feature fixture" file; the parity harness
materialises reference feature vectors from the release artifacts at runtime.
The boundary-lock test hard-codes the released contract constants on purpose so
any un-approved change fails immediately.

---

## 9. Model Artifact Integrity

Authoritative artifacts (what inference actually loads):

| Artifact | Used by | Contents |
| --- | --- | --- |
| `ml/artifacts/model.joblib` | transpiler, parity, ml engine | `pipeline`, `preprocessor`, `decision_threshold` (0.047080098731950626), `model_name`, `model_version`, `trained_at` |
| `ml/artifacts/feature_names.json` | transpiler, parity, contracts | the 34 features in exact order, `count: 34` |
| `ml/artifacts/model_metadata.json` | transpiler, engine, reports | hyperparameters, label strategy, train dates, metrics |
| `ml/artifacts/preprocessor.joblib` | ml `InferenceEngine` | train-fitted `FeaturePreprocessor` (medians, kept/dropped) |
| `ml/artifacts/station_thresholds.csv` | backend scoring, labeling | per-station label thresholds |
| `backend/artifacts/*` | backend `predictor.py` | **production copy** of model/metadata/features; `model.joblib` here carries `preprocessor_state`. Must stay byte-equivalent in values to `ml/artifacts/*` |
| `backend/app/station_registry.json` | backend scoring | gauge datum (`gauge_datum_m`), label thresholds, station metadata |
| `esp32/src/flood_model_params.h` | ESP32 build | `FLD_*` constants, `FLD_FEATURE_MEDIANS`, risk band floors (transpiler-generated) |
| `esp32/src/flood_model_data.c` / `.h` | ESP32 build | 150 trees as `FloodNode` tables (transpiler-generated, lossless) |

Verified as of this contract: both artifact sets agree on decision threshold,
medians, `kept_names`, feature names, and metadata feature list.

No checksums/hashes are currently published in the repo, so **none are claimed
here**. Integrity is enforced functionally: the transpiler recompiles
`predict_proba` from the emitted constants and prints the max error
(expected ~1e-16), and the parity harness verifies runtime equivalence.

---

## 10. ESP32 Contract

Deployment boundary on device:

```
raw sensors (ultrasonic WL, DHT11, YF-S201 flow)
  → hourly telemetry (stage = WL − gauge_zero, rain in mm)
  → historical buffer (FldHistory, gap hours backfilled NaN)
  → 34-feature vector (fld_compute_features)
  → median preprocessing (FLD_FEATURE_MEDIANS)
  → C gradient boosting (flood_model.c) → sigmoid probability
  → event decision (flood_model_event) + risk level (flood_model_risk_level)
```

- The model is **not a current-reading classifier**: 29 of 34 features come
  from historical stage/rainfall context. It depends on uninterrupted hourly
  history.
- Maximum history requirement is **720 hours (30 days)** — the window of
  `stage_range_pos_720h`. `FLD_MAX_HOURS = 720` in `esp32/src/flood_features.h`
  bounds the buffer. The 168h window needs `min_periods=72` (≥3 days) and the
  720h window needs `min_periods=168` (≥7 days) before its features leave the
  NaN→median fallback.
- Rainfall is a **hard dependency** for 11 of 34 features. A station with no
  rainfall feed degrades those features to medians; never synthesize rainfall.
- Temperature, humidity, and flow are **not** model inputs (used elsewhere on
  the node only).
- The transpiled tree tables and feature pipeline must only be regenerated by
  `ml/esp32_transpile.py` from the authoritative artifacts (it is lossless and
  self-verifying).

---

## 11. Change Control

Any change to: feature engineering, feature ordering, preprocessing/medians,
the model artifact, model decision threshold, severity thresholds, station
label thresholds, C transpilation, or the C feature implementation —
**requires** re-running parity + boundary validation and updating this contract
with the new measured results.

If the model is **retrained**, the following must be updated **together**:
new artifact set (`model.joblib`, `feature_names.json`, `model_metadata.json`,
`preprocessor.joblib`, `station_thresholds.csv`), re-run
`ml/esp32_transpile.py`, the C constants, the boundary-lock test constants
(intentionally — so the lock fails until someone validates the new release),
the parity results, and this document. Threshold/band changes are
intentionally not silent.

---

## 12. Current Validation Status

| Component | Status |
| --- | --- |
| Python tests (ml suite) | 40 passed, 0 failed, 0 skipped (incl. boundary + parity) |
| Feature parity (Python ↔ C) | PASS (max diff 5.0e-05) |
| Model parity (Python ↔ C) | PASS (max proba diff 1.6e-07 / 7.4e-08) |
| Risk parity (Python ↔ C) | PASS (0 risk mismatches) |
| Boundary tests | PASS |
| Parity in normal test workflow | PASS (runs inside `python -m pytest tests`) |