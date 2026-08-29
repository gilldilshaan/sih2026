# Dataset Relationships

_Generated 2026-08-28 22:15 UTC — all numbers measured, not assumed._

## Network structure

All CWC telemetry exports share one station-metadata schema (`Station, State, District, River, Basin, Latitude, Longitude, …)`, so joins are
possible on **station name** (primary) and **coordinates** (secondary).

## Water level (basin file: `rwl_tel_hr_cwc_003_2021_2025.csv`)

- stations: 22
- rows: 421,469 · 2021-01-01 00:00:00 → 2025-12-31 14:00:00 · median interval 60 min
- coordinates present: 100%
- discharge-available flag (`Is_DischargeDataAvailable=Yes`) stations: see file

## Rainfall ↔ water-level station overlap

- rainfall files: ['rainfall_tel_hr_cwc_jh_2021_2025.csv', 'rainfall_tel_hr_cwc_od_2021_2025.csv', 'rainfall_tel_hr_cwc_wb_2021_2025.csv']
- rainfall gauges: 129 · rows: 494,676
- **exact station-name overlap with WL network: 22 stations**
- matched in the pilot pipeline: 22 by name (the CWC network reuses identical station names across measurement types)

## Discharge ↔ water-level overlap

- discharge gauges: 34 · rows: 1,311,575 · 2000-01-10 04:13:00 → 2025-12-31 23:45:00
- exact station-name overlap with the pilot WL network: **0**
- consequence: discharge features are all-NaN for this basin and are **dropped from the feature matrix** (recorded in the training log); discharge fusion remains available for basins whose state files overlap.

## RF25 gridded rainfall

- 0.25° daily all-India grids, 2021–2025 (5 NetCDF files, ~25 MB each).
- Joinable to any station by grid-cell lookup. **Not used in the pilot**: the daily total is only fully known at day end, so hourly models would need a lag-1-day join; kept as a documented spatial extension.

## FIRMS active-fire detections

- VIIRS S-NPP (archive 2021→), NOAA-20 (archive 2021→), NOAA-21 (NRT 2024→); columns: latitude, longitude, brightness, acq_date, acq_time, confidence, frp, daynight.
- Supports **fire** presence labels for a future fire milestone — out of scope for the flood target (no fire-relevant predictor features exist in the current hydrological datasets).

## Not usable for training

- `3b01bcb8-…csv`: single-day AQI snapshot (no time series).
- `POWER_Point_Hourly_*.csv`: two-month point weather extracts at 30.73°N 76.78°E; useful only for a future Chandigarh-region pilot.
- `*.crdownload` files: incomplete browser downloads of the FIRMS ZIPs.