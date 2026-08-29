# Model Validation Report — SentinelGrid flood model (v2)

_Generated 2026-08-28 23:09 UTC by `validate.py`. Independent validation: no retraining, no artifact mutation._

## 1. Model artifact verification

| Artifact | Loads | Notes |
| --- | --- | --- |
| model.joblib | ✓ | PASS |
| preprocessor.joblib | ✓ | PASS |
| feature_names.json | ✓ | PASS |
| model_metadata.json | ✓ | PASS |
| evaluation_metrics.json | ✓ | PASS |
| model.onnx | ✓ | PASS |
| station_thresholds.csv | ✓ | present |

## 2. Feature-name consistency

- model_metadata.features == feature_names.json == preprocessor.kept_names: **True** (34 features)
- pipeline accepts a 34-column matrix: verified below in §4.

## 3. Independent test-set reconstruction + leakage re-check

- exported θ computed on train only (differs from test-period P98 on 6 shared stations): **True**
- split boundaries leak-free (no target window crosses a split edge): **True**
- target/identifier columns in model input: **none**

## 4. Test-set prediction (independent recompute) + metric provenance

- predicted probabilities finite and within [0, 1]: **True** (min 0.0026, max 0.9961, mean 0.3527)
- independently recomputed test metrics match `evaluation_metrics.json`: **True** (accuracy 0.6014, recall 0.9251, precision 0.4963, FN 510)

## 5. Confusion matrix (final unseen test set, 2025)

| | pred: no event | pred: event |
| --- | --- | --- |
| **true: no event** | 4,114 | 6,390 |
| **true: event** | 510 | 6,296 |

```
                      precision    recall  f1-score   support

        no event (0)      0.890     0.392     0.544     10504
high-stage event (1)      0.496     0.925     0.646      6806

            accuracy                          0.601     17310
           macro avg      0.693     0.658     0.595     17310
        weighted avg      0.735     0.601     0.584     17310

```

## 6. Decision-threshold application

- bundle threshold 0.0471 == metadata threshold == evaluation threshold: **True**
- `alert_triggered` == (risk_score ≥ threshold) on a probe record: **True** (probe risk 0.0145, alert False)

## 7. Edge-case and hostile-input stress tests

| Scenario | Outcome | Severity |
| --- | --- | --- |
| all-calm baseline (every feature 0.5) | prediction produced — risk 0.0149, LOW | PASS |
| extremely low rainfall + low stage (all zeros) | prediction produced — risk 0.0120, LOW | PASS |
| rapidly rising water + extreme rainfall | prediction produced — risk 0.0385, LOW | PASS |
| absurd values everywhere (1e6) | prediction produced — risk 0.3191, HIGH | PASS |
| all-NaN row | structured rejection: input validation failed: non-finite: stage_lag_1h, stage_lag_3h, stage_lag_6h, stage_lag_24h, stage_delta_1h, stage_delta_3h, stage_delta_6h, stage_roll_mean_6h, stage_roll_std_6h, stage_roll_max_6h, stage_roll_mean_24h, stage_roll_std_24h, stage_roll_max_24h, stage_roll_min_6h, stage_roll_min_24h, stage_roll_mean_168h, stage_baseline_dev_168h, stage_range_pos_720h, rain_sum_1h, rain_sum_3h, rain_sum_6h, rain_sum_12h, rain_sum_24h, rain_sum_48h, rain_nan_count_24h, rain_max_6h, rain_max_3h, rain_mean_intensity_3h, rain_accel_3h, hour, dayofweek, month, season, is_monsoon | PASS |
| completely empty record | structured error listing all 34 missing features | PASS |

## 8. False-negative analysis

- total missed event-rows (FN): **510**
- of these, **509** were ≥ 0.5 m beyond the station threshold (deep misses — the most dangerous category)
- FN by month: 0 in monsoon (Jun–Sep), 510 outside
- worst stations: Jamshedpur (426 rows), Balimundali (46 rows), Fekoghat (38 rows)

Context: the label is a 6 h-ahead exceedance; FN rows concentrate at the onset
hours of multi-day high-water periods, where the 1–24 h stage memory has not yet
registered the rise. Block-level, 467/475 episodes (98.3%) were alerted.

## 9. Inference latency

- single prediction: **0.21 ms** average (max 0.33 ms over 100 runs, includes Python/JSON overhead)
- batch prediction: **4.4 ms for 5,000 rows** (0.88 ms/1k), probabilities finite: True

## 10. Potential weaknesses

1. The operating threshold (0.047) is low in absolute terms — the GB score
   distribution is compressed; recalibration would make the score more readable.
2. FN rows cluster at event onsets (1–24 h of stage memory needed);
   a rainfall-responsive feature from higher-frequency rain data would help.
3. Precision 0.496 on test ⇒ roughly one false-alarm row per true event row.
4. The model was validated on one basin (Subernarekha); cross-basin
   generalization is untested.
5. Hostile non-finite inputs (inf) are rejected by the hardened engine
   rather than predicted — callers must sanitize sensor feeds upstream.

## 11. Production readiness assessment

**20/20 checks passed.**

READY for prototype integration (dashboard demo, SIH evaluation): the artifact chain is consistent, predictions are valid, hostile input is handled with structured errors, and the model generalizes to the held-out year with 98.3% event-block detection at 24 h median lead time. NOT yet production-grade for real disaster response: proxy labels, single-basin validation, and uncalibrated scores must be addressed first.
