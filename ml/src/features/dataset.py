"""Canonical training-dataset construction for the Subernarekha pilot.

Pipeline:
  1. load basin water-level file  (stage = WL − gauge zero)
  2. load state rainfall files, match one rain gauge per WL station
     (exact station name first, then nearest coordinates ≤ max_join_km)
  3. load discharge files, match by exact station name where covered
  4. quality-clean every series (counts recorded, nothing silently dropped)
  5. build causal features + target columns
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd

from src.ingestion.loaders import (
    load_discharge,
    load_rainfall,
    load_water_level,
    station_summary,
)
from src.features.build import build_features, feature_catalog_markdown
from src.preprocessing.quality import clean_rainfall, clean_water_level, QualityReport
from src.utils.config import Config
from src.utils.geo import haversine_km


@dataclass
class FusionStats:
    wl_rows: int = 0
    wl_stations: int = 0
    rain_rows: int = 0
    rain_stations: int = 0
    discharge_rows: int = 0
    matched_by_name: int = 0
    matched_by_distance: int = 0
    unmatched: int = 0
    rain_match_report: list[str] = None  # type: ignore[assignment]

    def __post_init__(self) -> None:
        if self.rain_match_report is None:
            self.rain_match_report = []


def _match_rain_gauges(
    wl_stations: pd.DataFrame, rain_stations: pd.DataFrame, max_km: float, stats: FusionStats
) -> dict[str, tuple[str, str]]:
    """Map WL station → (rain station, method). Name match first, then nearest."""
    mapping: dict[str, tuple[str, str]] = {}
    rain_names = {str(s).strip().upper(): s for s in rain_stations["station"]}
    rain_coords = rain_stations.dropna(subset=["lat", "lon"])

    for _, wl in wl_stations.iterrows():
        name = str(wl["station"]).strip().upper()
        if name in rain_names:
            mapping[wl["station"]] = (rain_names[name], "name")
            stats.matched_by_name += 1
            continue
        if pd.isna(wl["lat"]) or pd.isna(wl["lon"]) or rain_coords.empty:
            stats.unmatched += 1
            stats.rain_match_report.append(f"{wl['station']}: no coordinates → unmatched")
            continue
        best, best_km = None, float("inf")
        for _, rg in rain_coords.iterrows():
            km = haversine_km(wl["lat"], wl["lon"], rg["lat"], rg["lon"])
            if km < best_km:
                best, best_km = rg["station"], km
        if best is not None and best_km <= max_km:
            mapping[wl["station"]] = (best, "distance")
            stats.matched_by_distance += 1
            stats.rain_match_report.append(
                f"{wl['station']} ← {best} ({best_km:.1f} km, nearest-gauge)"
            )
        else:
            stats.unmatched += 1
            stats.rain_match_report.append(
                f"{wl['station']}: nearest rain gauge {best} at {best_km:.1f} km (> {max_km} km)"
            )
    return mapping


def build_canonical_dataset(cfg: Config) -> tuple[pd.DataFrame, dict[str, QualityReport], FusionStats]:
    reports: dict[str, QualityReport] = {}
    stats = FusionStats()

    # 1. Water level (label basis)
    wl_raw = load_water_level(cfg.basin_file, cfg.time_format)
    wl, wl_rep = clean_water_level(wl_raw, cfg.basin_file.name)
    reports[cfg.basin_file.name] = wl_rep
    stats.wl_rows = len(wl)
    stats.wl_stations = int(wl["station"].nunique())
    wl_stations = station_summary(wl)

    # 2. Rainfall gauges from the basin's states
    rain_frames = []
    for rf in cfg.rainfall_files:
        if not rf.exists():
            continue
        r_raw = load_rainfall(rf, cfg.time_format)
        r_clean, r_rep = clean_rainfall(r_raw, rf.name)
        reports[rf.name] = r_rep
        stats.rain_rows += len(r_clean)
        rain_frames.append(r_clean)
    rain_all = (
        pd.concat(rain_frames, ignore_index=True) if rain_frames else pd.DataFrame()
    )
    if not rain_all.empty:
        stats.rain_stations = int(rain_all["station"].nunique())
        rain_stations = station_summary(rain_all)
        mapping = _match_rain_gauges(wl_stations, rain_stations, cfg.rainfall_max_join_km, stats)
    else:
        mapping = {}

    # Attach the matched rain series to each WL station (renamed so the
    # feature builder sees it as that station's own rain channel).
    rain_matched_parts = []
    for wl_station, (rain_station, _method) in mapping.items():
        sub = rain_all[rain_all["station"] == rain_station].copy()
        if sub.empty:
            continue
        sub["station"] = wl_station
        rain_matched_parts.append(sub)
    rain_matched = (
        pd.concat(rain_matched_parts, ignore_index=True)
        if rain_matched_parts
        else pd.DataFrame(columns=["station", "time", "value"])
    )

    # 3. Discharge where state files cover the basin's stations
    wl_states = set(wl["state"].dropna().unique())
    discharge_parts = []
    discharge_rows = 0
    for path in sorted(cfg.raw_dir.glob("river_discharge_*.csv")):
        state_code = path.name.split("_cwc_")[1].split("_")[0]
        if not any(s.lower().startswith(state_code) or state_code in s.lower() for s in wl_states):
            continue
        d_raw = load_discharge(path, cfg.time_format)
        discharge_rows += len(d_raw)
        names = set(wl["station"].str.strip().str.upper())
        sub = d_raw[d_raw["station"].str.strip().str.upper().isin(names)].copy()
        if not sub.empty:
            discharge_parts.append(sub)
    discharge_matched = (
        pd.concat(discharge_parts, ignore_index=True)
        if discharge_parts
        else pd.DataFrame(columns=["station", "time", "value"])
    )
    stats.discharge_rows = discharge_rows

    # 4. Features (causal) — hourly per station.
    stage_hourly = wl[["station", "time", "stage"]].copy()
    rain_hourly = rain_matched[["station", "time", "value"]] if not rain_matched.empty else None
    dis_hourly = (
        discharge_matched[["station", "time", "value"]] if not discharge_matched.empty else None
    )
    feature_df = build_features(stage_hourly, rain_hourly, dis_hourly, cfg.horizon_hours)

    # Keep datum metadata out; keep WL value for reference.
    feature_df = feature_df.merge(
        wl[["station", "time", "value"]].rename(columns={"value": "wl_abs"}),
        on=["station", "time"],
        how="left",
    )

    return feature_df, reports, stats
