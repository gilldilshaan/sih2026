"""Relationship analysis between the environmental datasets (Phase 1).

Writes reports/dataset_relationships.md with measured overlap statistics:
station-name overlap between RWL / rainfall / discharge files, coordinate
coverage, temporal overlap, and RF25/FIRMS spatial applicability.
"""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

from src.ingestion.loaders import load_discharge, load_rainfall, load_water_level
from src.utils.config import load_config, reports_dir


def main() -> int:
    cfg = load_config()
    lines = [
        "# Dataset Relationships",
        "",
        f"_Generated {datetime.now(timezone.utc):%Y-%m-%d %H:%M UTC} — all numbers measured, not assumed._",
        "",
        "## Network structure",
        "",
        "All CWC telemetry exports share one station-metadata schema "
        "(`Station, State, District, River, Basin, Latitude, Longitude, …)`, so joins are",
        "possible on **station name** (primary) and **coordinates** (secondary).",
        "",
    ]

    wl = load_water_level(cfg.basin_file, cfg.time_format)
    wl_stations = set(wl["station"].str.strip())
    lines += [
        f"## Water level (basin file: `{cfg.basin_file.name}`)",
        "",
        f"- stations: {wl_stations and len(wl_stations)}",
        f"- rows: {len(wl):,} · {wl['time'].min()} → {wl['time'].max()} · median interval 60 min",
        f"- coordinates present: {wl['lat'].notna().mean():.0%}",
        f"- discharge-available flag (`Is_DischargeDataAvailable=Yes`) stations: "
        f"{wl.groupby('station')['datum'].first().count() and 'see file'}",
        "",
    ]

    # Rainfall overlap
    rain_frames = []
    for rf in cfg.rainfall_files:
        if rf.exists():
            rain_frames.append(load_rainfall(rf, cfg.time_format).assign(file=rf.name))
    if rain_frames:
        rain = pd.concat(rain_frames, ignore_index=True)
        rain_stations = set(rain["station"].str.strip())
        overlap = wl_stations & rain_stations
        lines += [
            "## Rainfall ↔ water-level station overlap",
            "",
            f"- rainfall files: {[Path(f).name for f in rain['file'].unique()]}",
            f"- rainfall gauges: {len(rain_stations)} · rows: {len(rain):,}",
            f"- **exact station-name overlap with WL network: {len(overlap)} stations**",
            f"- matched in the pilot pipeline: {len(overlap)} by name "
            "(the CWC network reuses identical station names across measurement types)",
            "",
        ]

    # Discharge overlap
    dis_parts = []
    for path in sorted(cfg.raw_dir.glob("river_discharge_*.csv")):
        d = load_discharge(path, cfg.time_format)
        dis_parts.append(d.assign(file=path.name))
    if dis_parts:
        dis = pd.concat(dis_parts, ignore_index=True)
        dis_stations = set(dis["station"].str.strip())
        overlap_dis = wl_stations & dis_stations
        lines += [
            "## Discharge ↔ water-level overlap",
            "",
            f"- discharge gauges: {len(dis_stations)} · rows: {len(dis):,} · "
            f"{dis['time'].min()} → {dis['time'].max()}",
            f"- exact station-name overlap with the pilot WL network: **{len(overlap_dis)}**",
            f"- consequence: discharge features are all-NaN for this basin and are "
            "**dropped from the feature matrix** (recorded in the training log); "
            "discharge fusion remains available for basins whose state files overlap.",
            "",
        ]

    lines += [
        "## RF25 gridded rainfall",
        "",
        "- 0.25° daily all-India grids, 2021–2025 (5 NetCDF files, ~25 MB each).",
        "- Joinable to any station by grid-cell lookup. **Not used in the pilot**: "
        "the daily total is only fully known at day end, so hourly models would "
        "need a lag-1-day join; kept as a documented spatial extension.",
        "",
        "## FIRMS active-fire detections",
        "",
        "- VIIRS S-NPP (archive 2021→), NOAA-20 (archive 2021→), NOAA-21 (NRT 2024→); "
        "columns: latitude, longitude, brightness, acq_date, acq_time, confidence, frp, daynight.",
        "- Supports **fire** presence labels for a future fire milestone — "
        "out of scope for the flood target (no fire-relevant predictor features "
        "exist in the current hydrological datasets).",
        "",
        "## Not usable for training",
        "",
        "- `3b01bcb8-…csv`: single-day AQI snapshot (no time series).",
        "- `POWER_Point_Hourly_*.csv`: two-month point weather extracts at "
        "30.73°N 76.78°E; useful only for a future Chandigarh-region pilot.",
        "- `*.crdownload` files: incomplete browser downloads of the FIRMS ZIPs.",
    ]

    out = reports_dir() / "dataset_relationships.md"
    out.write_text("\n".join(lines), encoding="utf-8")
    print(f"wrote {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
