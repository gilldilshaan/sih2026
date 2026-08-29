# Labeling Strategy

_Generated 2026-08-28 22:51 UTC — numbers computed from the actual data._

## Available labels

**None.** The CWC telemetry exports contain measurement columns only. There
are no official warning-level, danger-level, or event-flag columns (verified
by schema audit). External CWC danger-level tables were not available.

## Chosen method — station-specific stage exceedance (proxy)

* `stage = water level − RL_of_zeroGauge`
* `θ_station = P98(stage)` on the **training period only**
* `label(t) = 1 ⇔ stage(t + 6h) ≥ θ_station`

## Justification

1. CWC gauges observe flood-relevant high stages; the top
   2% of a gauge's own stage distribution is a documented
   "action stage" proxy when official thresholds are unavailable.
2. Station-specific thresholds respect per-station hydraulics (an arbitrary
   global threshold is explicitly forbidden by the project rules).
3. θ fitted on training data only → no label leakage into validation/test.
4. 6 h horizon on exact-hourly telemetry = real early-warning lead time.

## Class distribution (actual)

| Split | Events (1) | Non-events (0) | Rows | Base rate |
| --- | --- | --- | --- | --- |
| train | 11,522 | 78,133 | 89,655 | 12.85% |
| validation | 9,356 | 28,132 | 37,488 | 24.96% |
| test | 7,703 | 9,607 | 17,310 | 44.50% |

Imbalance handling: class weights / scale-pos-weights inside every model
(no resampling of time-series rows — SMOTE-style methods risk temporal
leakage and are deliberately not used).

## Excluded stations

- Baripada: only 22 train rows (< 2000)
- Chandanpur: stage std 0.12 m < 0.3 m (possible gauge-datum mismatch)
- Jamsholaghat: stage std 0.00 m < 0.3 m (possible gauge-datum mismatch)
- Jeypore: stage std 0.12 m < 0.3 m (possible gauge-datum mismatch)
- Muri: stage std 0.21 m < 0.3 m (possible gauge-datum mismatch)
