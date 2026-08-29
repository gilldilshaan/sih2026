# Feature Catalog (v2)

All features are **causal**: computed from data at or before prediction time `t`. The target is always in the future (`t + horizon`).

| Feature | Formula | Requires | Window | Unit |
| --- | --- | --- | --- | --- |
| `stage_lag_1h` | stage(t−1h) | stage | 1h | m |
| `stage_lag_3h` | stage(t−3h) | stage | 3h | m |
| `stage_lag_6h` | stage(t−6h) | stage | 6h | m |
| `stage_lag_24h` | stage(t−24h) | stage | 24h | m |
| `stage_delta_1h` | stage(t) − stage(t−1h) | stage | 1h | m |
| `stage_delta_3h` | stage(t) − stage(t−3h) | stage | 3h | m |
| `stage_delta_6h` | stage(t) − stage(t−6h) | stage | 6h | m |
| `stage_roll_mean_6h` | mean(stage, 6h ending t) | stage | 6h | m |
| `stage_roll_std_6h` | std(stage, 6h ending t) | stage | 6h | m |
| `stage_roll_max_6h` | max(stage, 6h ending t) | stage | 6h | m |
| `stage_roll_mean_24h` | mean(stage, 24h ending t) | stage | 24h | m |
| `stage_roll_std_24h` | std(stage, 24h ending t) | stage | 24h | m |
| `stage_roll_max_24h` | max(stage, 24h ending t) | stage | 24h | m |
| `stage_roll_min_6h` | min(stage, 6h ending t) | stage | 6h | m |
| `stage_roll_min_24h` | min(stage, 24h ending t) | stage | 24h | m |
| `stage_roll_mean_168h` | mean(stage, 168h (7-day) ending t) — recent baseline | stage | 168h | m |
| `stage_baseline_dev_168h` | stage − stage_roll_mean_168h (deviation from normal conditions) | stage | 168h | m |
| `stage_range_pos_720h` | (stage − min)/(max − min) over 720h (30 days) — position in recent range | stage | 720h | 0–1 |
| `rain_sum_1h` | Σ rain(t−1h … t], min_count=1 | rain | 1h | mm |
| `rain_sum_3h` | Σ rain(t−3h … t], min_count=1 | rain | 3h | mm |
| `rain_sum_6h` | Σ rain(t−6h … t], min_count=1 | rain | 6h | mm |
| `rain_sum_12h` | Σ rain(t−12h … t], min_count=1 | rain | 12h | mm |
| `rain_sum_24h` | Σ rain(t−24h … t], min_count=1 | rain | 24h | mm |
| `rain_sum_48h` | Σ rain(t−48h … t], min_count=1 | rain | 48h | mm |
| `rain_nan_count_24h` | missing rain hours in last 24 h | rain | 24h | count |
| `rain_max_6h` | max hourly rain in last 6 h | rain | 6h | mm |
| `rain_max_3h` | max hourly rain in last 3 h | rain | 3h | mm |
| `rain_mean_intensity_3h` | rain_sum_3h / 3 — mean rainfall intensity | rain | 3h | mm/h |
| `rain_accel_3h` | rain_sum_3h(t) − rain_sum_3h(t−3h) — rainfall acceleration | rain | 3h+3h | mm |
| `discharge_lag_1h` | discharge(t−1h) | discharge | 1h | m3/s |
| `discharge_lag_6h` | discharge(t−6h) | discharge | 6h | m3/s |
| `discharge_delta_6h` | discharge(t) − discharge(t−6h) | discharge | 6h | m3/s |
| `hour` | hour of day of t | time | — | h |
| `dayofweek` | day of week of t (0=Mon) | time | — | day |
| `month` | month of year of t | time | — | month |
| `season` | meteorological season (0=DJF,1=MAM,2=JJA,3=SON) | time | — | index |
| `is_monsoon` | month ∈ {Jun..Sep} | time | — | flag |

Missing telemetry is **never interpolated**: rain accumulation uses `min_count=1` and a `rain_nan_count_24h` feature exposes sensor gaps instead of hiding them. Long-window baselines (168 h / 720 h) use `min_periods` so early rows stay usable.