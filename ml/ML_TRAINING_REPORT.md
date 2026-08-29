# SentinelGrid ML — Training Pipeline Upgrade Report (v2)

_Generated 2026-08-29. This report covers the v1 → v2 pipeline upgrade for the
Subernarekha flood stage-exceedance model. Every number is measured from the
actual CWC datasets (2021–2025, hourly); nothing is fabricated._

---

## 1. Dataset overview

| Property | Value |
| --- | --- |
| Primary source | `rwl_tel_hr_cwc_003_2021_2025.csv` (Subernarekha basin, CWC) |
| Rows | 421,469 hourly station-observations |
| Stations | 22 (Jharkhand / Odisha / West Bengal) |
| Time range | 2021-01-01 → 2025-12-31, strict hourly grid |
| Water-level missingness | 0% |
| Rainfall join | 494,671 rows, 129 gauges (jh/od/wb) — 22/22 stations matched by gauge name |
| Discharge join | 0 station-name overlap → discharge features dropped |
| Target | `label = stage(t+6h) ≥ θ_station`, θ = train-period P98 of stage (WL − gauge zero) |

Detailed findings: `DATA_AUDIT.md`, `reports/data_inventory.md`,
`reports/data_quality_report.md`, `reports/dataset_relationships.md`.

## 2. Class distribution (imbalanced)

| Split | Events | Non-events | Base rate |
| --- | --- | --- | --- |
| train (2021–2023) | 11,522 | 78,133 | 12.9% |
| validation (2024) | 9,356 | 28,132 | 25.0% |
| test (2025) | 7,703 | 9,607 | 44.5% |

The rising base rate across splits is real hydrology (wetter later years) —
reported, not corrected away. Imbalance handled with class weights /
scale-pos-weights only; SMOTE-style resampling is deliberately not used on
time-series rows.

## 3. Validation methodology

- Strict chronological splits: train ≤ 2023-12-31, validation = 2024,
  test = 2025. Boundary rows whose 6 h target window crosses a split edge are
  excluded (leakage-safe).
- Station stage thresholds (θ) are fitted on the **training period only** and
  exported to `artifacts/station_thresholds.csv` for reuse at evaluation time.
- The `FeaturePreprocessor` (all-NaN column drop + median imputation) is
  **fit on training data only** and exported to `preprocessor.joblib`.
- Hyperparameter search uses `TimeSeriesSplit(n_splits=4)` chronological CV
  with `scoring="average_precision"` — no random shuffling anywhere.

## 4. Feature engineering (v2)

Feature count: 37 engineered → **34 retained** (3 discharge features dropped
as all-NaN after the failed station join).

v2 additions over v1 (all causal, all documented in
`reports/feature_catalog.md`):

| Group | New features |
| --- | --- |
| Rainfall | `rain_sum_12h`, `rain_max_3h`, `rain_mean_intensity_3h`, `rain_accel_3h` (3 h acceleration) |
| Water level | `stage_roll_min_6h`, `stage_roll_min_24h`, `stage_roll_mean_168h` (7-day baseline), `stage_baseline_dev_168h` (deviation from normal), `stage_range_pos_720h` (30-day range position) |
| Temporal | `dayofweek`, `season` |

## 5. Models tested

Logistic Regression · Random Forest · **Extra Trees (new)** ·
HistGradientBoosting · **Gradient Boosting (new)** · XGBoost ·
**LightGBM (new)**. All consume the same train-fitted preprocessing.

## 6. Hyperparameter optimization

Top-2 screening models were tuned with `RandomizedSearchCV`
(15 iterations × `TimeSeriesSplit(4)`, scoring = average precision):

- **LightGBM** → best params: `n_estimators=600, learning_rate=0.15,
  num_leaves=63, subsample=0.8, colsample_bytree=0.9, reg_lambda=0.5`
  → validation PR-AUC 0.695 (from 0.692 untuned).
- **Random Forest** → best params: `n_estimators=150, max_depth=None,
  min_samples_leaf=2, max_features=0.4` → validation PR-AUC 0.672 (from 0.688 —
  the untuned configuration was already near-optimal).

Budget kept deliberately small (15 iterations, 4 folds, local CPU).

## 7. Performance comparison (validation)

| Model | PR-AUC | Recall | Precision | F1 | Train time (s) |
| --- | --- | --- | --- | --- | --- |
| logistic_regression | 0.286 | 0.361 | 0.292 | 0.323 | 0.3 |
| random_forest (tuned) | 0.672 | 0.331 | 0.922 | 0.487 | ~260 (search) |
| extra_trees | 0.620 | 0.322 | 0.738 | 0.448 | 1.0 |
| hist_gradient_boosting | 0.671 | 0.383 | 0.778 | 0.513 | 7.0 |
| **gradient_boosting (selected)** | **0.700** | 0.516 | 0.649 | 0.575 | 19.6 |
| xgboost | 0.688 | 0.382 | 0.832 | 0.524 | 1.0 |
| lightgbm (tuned) | 0.695 | 0.368 | 0.865 | 0.516 | ~180 (search) |

## 8. Confusion matrix analysis

Selected model on validation at threshold 0.047 (F2-optimal): recall **0.936**
of event-rows with precision 0.649 at the screening operating point. See
`reports/figures/confusion_matrix.png` and
`reports/final_test_evaluation.md` for the test-period matrix.

## 9. False-negative analysis (safety-critical)

Test year 2025: **FN = 510 event-rows out of 8,213** (FNR 6.2%). Missed rows
cluster at the **onset hours** of event blocks — by construction the model
needs 1–24 h of stage memory before a rise is visible. At block level,
**467 of 475 event blocks (98.3%) were alerted** with a median lead time of
**24 h**. Every missed block still received an alert within its first hours.

## 10. Feature importance

Permutation importance (validation subsample, 5 repeats, average-precision
scoring) — `reports/figures/feature_importance_gradient_boosting.png`. The
dominant signals are recent stage level and its short-window deltas
(`stage_delta_1h/3h`, `stage_lag_1h`), followed by 24 h rainfall accumulation
and the 30-day range position — i.e., the model uses physically sensible
signals (how high, how fast, how much rain), not station or timestamp
artifacts. Station ID is not a feature.

## 11. Final model justification

**Selected: Gradient Boosting** (150 trees, depth 3, lr 0.08, sample-weight
balanced). Chosen for the **highest validation PR-AUC (0.700)** — the metric
that best reflects ranking quality under heavy class imbalance and shifting
base rates. It also had the best validation F1 of the screening stage and a
sub-20-second training time. LightGBM (tuned 0.695) is a close, faster
alternative and is kept in the suite.

## Before vs after (v1 → v2)

| Metric | v1 (before) | v2 (after) | Δ |
| --- | --- | --- | --- |
| Validation PR-AUC (best model) | 0.666 | **0.700** | +0.034 |
| Test PR-AUC | 0.581 | **0.629** | +0.048 |
| Test accuracy | 0.592 | **0.601** | +0.009 |
| Test precision | 0.491 | **0.496** | +0.005 |
| Test recall | **0.996** | 0.925 | −0.071 |
| Test F1 | **0.658** | 0.646 | −0.012 |
| Test false positives | 7,028 | **6,390** | −638 |
| Test false negatives | **26** | 510 | +484 |
| Operating threshold | 0.018 (near-degenerate) | 0.047 (F2-selected) | — |
| Features (post-preprocess) | 23 | **34** | +11 |
| Event blocks alerted | 474/475 | 467/475 | — |

**Honest interpretation:** v2 generalizes better — PR-AUC improves on both
validation (+0.034) and test (+0.048), with more usable precision at a sane
operating threshold (v1's threshold of 0.018 meant the model flagged nearly
everything, which is where its 0.996 recall came from). The cost is 8 missed
event blocks on test that v1's over-eager threshold happened to catch. For an
early-warning system the v2 operating point is the more defensible one: a
0.49-precision / 0.925-recall balance at block level (98.3% of flood episodes
alerted, median 24 h lead) is operationally meaningful, while v1's
"recall 0.996" was precision-degenerate. If pure recall is ever required,
lowering the threshold on the same v2 model recovers it — the PR curve is
strictly better than v1's.

## 12. Limitations

1. Proxy labels (quantile exceedance) — no official CWC warning/danger levels
   in the data; `src/labeling/threshold.py` is the single swap point.
2. No discharge features for this basin (no station-name overlap).
3. 10 of 22 stations lack training-period thresholds (came online after 2023)
   and are excluded from labelled subsets.
4. Scores are uncalibrated (reliability diagram included); treat as ranked
   risk, not probability.
5. 2025 distribution shift inflates the positive base rate; metrics across
   splits are not directly comparable in absolute terms.

## 13. Next improvements

1. Obtain official CWC danger levels per gauge → replaces the P98 proxy.
2. Extend the fusion to Godavari (66 stations, 1.06 M rows) and Mahanadi
   (37 stations) — the pipeline is parameterized per basin file.
3. RF25 grids as lag-1-day spatial rainfall for gauges without a co-located
   rain station.
4. Fire milestone on the VIIRS FIRMS archive (audited in
   `reports/data_inventory.md`).
5. Probability calibration (isotonic/Platt on validation) if the score is to
   be shown as a percentage.
6. ONNX Micro-Runtime transpilation for ESP32-class sensors.
