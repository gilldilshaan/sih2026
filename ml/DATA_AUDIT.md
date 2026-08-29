# DATA AUDIT — SentinelGrid flood pilot (canonical training dataset)

_Generated 2026-08-28 22:56 UTC from `artifacts/training_dataset.parquet` (built by `src/features/dataset.py` from the raw CWC telemetry — nothing in this document is assumed)._

## 1. Dimensions

- rows: **831,545**
- columns: **49** (39 candidate features + 11 bookkeeping/target columns)

## 2. Columns and dtypes

| Column | Dtype | Role |
| --- | --- | --- |
| `station` | str | target/bookkeeping |
| `time` | datetime64[us] | target/bookkeeping |
| `target_time` | datetime64[us] | target/bookkeeping |
| `target_stage` | float64 | target/bookkeeping |
| `stage_lag_1h` | float64 | feature |
| `stage_lag_3h` | float64 | feature |
| `stage_lag_6h` | float64 | feature |
| `stage_lag_24h` | float64 | feature |
| `stage_delta_1h` | float64 | feature |
| `stage_delta_3h` | float64 | feature |
| `stage_delta_6h` | float64 | feature |
| `stage_roll_mean_6h` | float64 | feature |
| `stage_roll_std_6h` | float64 | feature |
| `stage_roll_max_6h` | float64 | feature |
| `stage_roll_mean_24h` | float64 | feature |
| `stage_roll_std_24h` | float64 | feature |
| `stage_roll_max_24h` | float64 | feature |
| `stage_roll_min_6h` | float64 | feature |
| `stage_roll_min_24h` | float64 | feature |
| `stage_roll_mean_168h` | float64 | feature |
| `stage_baseline_dev_168h` | float64 | feature |
| `stage_range_pos_720h` | float64 | feature |
| `rain_sum_1h` | float64 | feature |
| `rain_sum_3h` | float64 | feature |
| `rain_sum_6h` | float64 | feature |
| `rain_sum_12h` | float64 | feature |
| `rain_sum_24h` | float64 | feature |
| `rain_sum_48h` | float64 | feature |
| `rain_nan_count_24h` | float64 | feature |
| `rain_max_6h` | float64 | feature |
| `rain_max_3h` | float64 | feature |
| `rain_mean_intensity_3h` | float64 | feature |
| `rain_accel_3h` | float64 | feature |
| `discharge_lag_1h` | float64 | feature |
| `discharge_lag_6h` | float64 | feature |
| `discharge_delta_6h` | float64 | feature |
| `hour` | int32 | feature |
| `dayofweek` | int32 | feature |
| `month` | int32 | feature |
| `season` | int32 | feature |
| `is_monsoon` | float64 | feature |
| `stage` | float64 | target/bookkeeping |
| `rain` | float64 | target/bookkeeping |
| `discharge` | float64 | target/bookkeeping |
| `wl_abs` | float64 | target/bookkeeping |
| `threshold` | float64 | target/bookkeeping |
| `rows` | float64 | feature |
| `std` | float64 | feature |
| `label` | Int64 | target/bookkeeping |

## 3. Target variable

`label` = 1 if `stage(t + 6h) ≥ θ_station`, where `stage = water level − RL_of_zeroGauge` and `θ_station = P98(stage)` computed **on the training period only** per station (proxy for action stage — no official warning/danger levels exist in the data; see reports/labeling_strategy.md).

- θ range across the 7 eligible stations: 2.18 … 46.29 m

## 4. Class distribution

| Split | rows | events (1) | non-events (0) | event rate |
| --- | --- | --- | --- | --- |
| all | 831,545 | 14,958 | 816,587 | 1.8% |
| 2021–2023 (train era) | 471,864 | 2,383 | 469,481 | 0.5% |
| 2024 (val era) | 180,661 | 5,769 | 174,892 | 3.2% |
| 2025 (test era) | 179,020 | 6,806 | 172,214 | 3.8% |

Overall: 14,958 events vs 291,425 non-events — **imbalanced (1.8% positive)**; handled with class weights / scale-pos-weights, never with time-series resampling.

## 5. Missing values (per column)

| Column | Missing % |
| --- | --- |
| `discharge_lag_6h` | 100.0% |
| `discharge_delta_6h` | 100.0% |
| `discharge_lag_1h` | 100.0% |
| `discharge` | 100.0% |
| `rain` | 92.41% |
| `rain_sum_1h` | 92.41% |
| `rain_accel_3h` | 91.77% |
| `rain_sum_3h` | 89.64% |
| `rain_mean_intensity_3h` | 89.64% |
| `rain_max_3h` | 89.64% |
| `rain_sum_6h` | 87.5% |
| `rain_max_6h` | 87.5% |
| `wl_abs` | 86.42% |
| `rain_sum_12h` | 84.92% |
| `rain_sum_24h` | 81.27% |
| `stage_delta_6h` | 76.4% |
| `rain_sum_48h` | 76.11% |
| `stage_baseline_dev_168h` | 75.72% |
| `stage_delta_3h` | 75.63% |
| `stage_delta_1h` | 74.9% |
| `stage_range_pos_720h` | 74.33% |
| `stage_lag_24h` | 72.94% |
| `stage_lag_3h` | 72.93% |
| `stage_lag_6h` | 72.93% |
| `target_stage` | 72.93% |
| `stage_lag_1h` | 72.93% |
| `stage` | 72.93% |
| `stage_roll_mean_6h` | 69.84% |
| `stage_roll_max_6h` | 69.84% |
| `stage_roll_std_6h` | 69.84% |
| `stage_roll_min_6h` | 69.84% |
| `stage_roll_mean_168h` | 69.12% |
| `stage_roll_max_24h` | 68.88% |
| `stage_roll_mean_24h` | 68.88% |
| `stage_roll_std_24h` | 68.88% |
| `stage_roll_min_24h` | 67.51% |
| `threshold` | 63.15% |
| `rows` | 63.15% |
| `std` | 63.15% |
| `label` | 63.15% |

Missing telemetry is **never interpolated**; the preprocessor median-imputes for models that cannot consume NaN, and `rain_nan_count_24h` deliberately exposes rain sensor gaps as a feature.

## 6. Duplicate rows

- duplicate (station, time) rows in the canonical frame: **0** (raw duplicates are already removed during preprocessing with counts recorded in reports/data_quality_report.md)

## 7. Timestamp ordering

- every station's series is sorted ascending: **True** (enforced by the loaders)
- time range: 2021-01-01 00:00:00 → 2025-12-31 14:00:00, strict hourly grid per station (gap rows carry NaN and are excluded from labelled subsets when the target window is affected)

## 8. Unique stations

- 22 stations in the canonical frame (stations without a training-period stage threshold were dropped during labeling — see labeling_strategy.md)

## 9. Station-wise distribution

| Station | Rows | Events | Event rate | Stage min | Stage mean | Stage max |
| --- | --- | --- | --- | --- | --- | --- |
| Adityapur | 43,776 | 317 | 0.7% | 2.29 | 7.38 | 59.29 |
| Balimundali | 43,776 | 6,417 | 14.7% | 1.43 | 15.69 | 58.85 |
| Bara Ghagara | 43,776 | 0 | 0.0% | nan | nan | nan |
| Baripada | 43,660 | 0 | 0.0% | -1.00 | -0.48 | 7.47 |
| Basantpur | 12,950 | 0 | 0.0% | nan | nan | nan |
| Chandanpur | 43,762 | 0 | 0.0% | -0.53 | 0.54 | 10.45 |
| Chandil Dam | 43,762 | 0 | 0.0% | nan | nan | nan |
| Fekoghat | 43,762 | 363 | 0.8% | -0.61 | 1.96 | 14.54 |
| Galudih Barrage | 15,179 | 0 | 0.0% | 36.98 | 36.98 | 36.98 |
| Getalsud Reservoir | 15,221 | 0 | 0.0% | nan | nan | nan |
| Ghatsila | 5,282 | 0 | 0.0% | 3.58 | 3.73 | 52.22 |
| Jamshedpur | 43,767 | 3,526 | 8.1% | 0.00 | 6.59 | 17.60 |
| Jamsholaghat | 42,821 | 0 | 0.0% | 0.00 | 1.83 | 16.22 |
| Jeypore | 43,762 | 0 | 0.0% | -1.00 | 3.71 | 16.60 |
| Kanke Rd. Bridge | 43,773 | 0 | 0.0% | nan | nan | nan |
| Karkari Road Bridge | 43,764 | 236 | 0.5% | 5.81 | 8.36 | 59.81 |
| Mathani Road Bridge | 43,776 | 3,744 | 8.6% | 4.26 | 6.78 | 59.26 |
| Muri | 43,762 | 0 | 0.0% | 1.11 | 2.18 | 7.28 |
| Paradih | 43,776 | 0 | 0.0% | nan | nan | nan |
| Rajghat_1 | 43,762 | 355 | 0.8% | 3.80 | 4.60 | 11.05 |
| Rd.Bridge D/S of Chandil Dam | 43,776 | 0 | 0.0% | nan | nan | nan |
| Saraikela Rd. Bridge | 39,900 | 0 | 0.0% | nan | nan | nan |

## 10. Leakage analysis

Structural guarantees:

- the model matrix **excludes** all target/bookkeeping columns (`label, target_time, target_stage, stage, rain, discharge, wl_abs, threshold, label_dropped_no_threshold`) — only the 34 causal features are used;
- the **station identifier is not a feature** (prevents memorization); cross-station transfer is handled by stage normalization (WL − gauge zero);
- station stage **thresholds are fitted on the training period only** and stored to `artifacts/station_thresholds.csv` for reuse at evaluation time;
- splits are chronological and boundary-safe: rows whose 6 h target window crosses a split boundary are excluded.

Feature-level review (all windowed statistics end **at or before t**):

| Feature group | Verdict |
| --- | --- |
| `stage_lag_*`, `stage_delta_*` | ✔ past-only |
| `stage_roll_*` (6/24/168/720 h) | ✔ windows end at t |
| `rain_sum_*`, `rain_max_*` | ✔ windows end at t (hourly gauge value at t is known at t) |
| `rain_accel_3h` | ✔ difference of two past windows |
| `hour / dayofweek / month / season / is_monsoon` | ✔ derived from t |
| `rain_nan_count_24h` | ✔ missingness pattern, no future data |
| ~~`rain_sum_24h` from RF25 daily grids~~ | ⚠ deliberately NOT used: a same-day grid total is only known at day end — would leak intra-day future rain |

## 11. Suspicious / reviewed features

- `stage_lag_24h` vs `stage_roll_mean_168h`: correlated but complementary (short memory vs baseline) — kept for the tree models, redundant for the linear model.
- `rain_nan_count_24h`: encodes sensor outages; if a station is systematically offline during floods this could become a label proxy — monitored via the importance chart.
- `stage_range_pos_720h`: 30-day windows straddle monsoon transitions; window statistics are computed causally so no future rows participate.
- No station-ID, no raw timestamp, no target-derived column enters the model matrix.
