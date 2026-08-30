"""Fire-occurrence dataset builder from NASA FIRMS VIIRS archives.

Scientific contract (see ml/FIRE_MODEL_REPORT.md):
  - unit of prediction: (0.1° grid cell, calendar day) inside the Jharkhand
    pilot bbox
  - POSITIVE label: >=1 vegetation-fire detection (FIRMS `type == 0`) in the
    cell on that date, unioned across the S-NPP and NOAA-20 archives
  - NEGATIVE label: no detection that day. Caveat (documented): satellite
    non-detection is not proof of absence (overpass sampling, cloud, sub-
    pixel fires) — the model is therefore an OCCURRENCE/susceptibility
    classifier, not a fire-perfect detector.
  - features are strictly causal (information available on the morning of
    the predicted day): seasonality, cell geography, and rain history from
    the real CWC gauge network (nearest gauge per cell).
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

import numpy as np
import pandas as pd

# Jharkhand pilot bbox (matches the national-view scope)
LAT0, LAT1 = 21.95, 25.35
LON0, LON1 = 83.30, 87.95
CELL = 0.1
RAIN_FILES = (
    "rainfall_tel_hr_cwc_jh_2021_2025.csv",
    "rainfall_tel_hr_cwc_od_2021_2025.csv",
    "rainfall_tel_hr_cwc_wb_2021_2025.csv",
)

FEATURES = [
    "month_sin", "month_cos", "doy_sin", "doy_cos",
    "lat", "lon",
    "rain_7d", "rain_30d", "dry_spell",
]


@dataclass
class FireDataset:
    df: pd.DataFrame  # one row per (cell_id, date), with features + label
    meta: dict


def cell_id(lat: float, lon: float) -> tuple[int, int]:
    return (int((lat - LAT0) / CELL), int((lon - LON0) / CELL))


def load_fire_labels(raw_dir: Path) -> pd.DataFrame:
    """Union vegetation-fire detections (type==0) across both archives."""
    files = [
        raw_dir / "firms_sv" / "fire_archive_SV-C2_794276.csv",
        raw_dir / "firms_j1" / "fire_archive_J1V-C2_794274.csv",
    ]
    parts = []
    for f in files:
        if not f.exists():
            continue
        d = pd.read_csv(f, usecols=["latitude", "longitude", "acq_date", "type"])
        d = d[d["type"] == 0]
        d = d[(d.latitude >= LAT0) & (d.latitude <= LAT1)
              & (d.longitude >= LON0) & (d.longitude <= LON1)]
        parts.append(d[["latitude", "longitude", "acq_date"]])
    fires = pd.concat(parts, ignore_index=True)
    fires["acq_date"] = pd.to_datetime(fires["acq_date"])
    fires = fires[(fires.acq_date >= "2021-01-01") & (fires.acq_date <= "2025-12-31")]
    fires = fires[(fires.latitude >= LAT0) & (fires.latitude <= LAT1)
                  & (fires.longitude >= LON0) & (fires.longitude <= LON1)]
    fires["lat_cell"] = ((fires.latitude - LAT0) / CELL).astype(int)
    fires["lon_cell"] = ((fires.longitude - LON0) / CELL).astype(int)
    return fires


def load_gauge_daily_rain(raw_dir: Path) -> pd.DataFrame:
    """Daily rainfall per gauge (mm/day), causal by construction."""
    parts = []
    for name in RAIN_FILES:
        f = raw_dir / "tinyml" / name
        if f.exists():
            d = pd.read_csv(f, usecols=["Station", "Data Acquisition Time",
                                        "Telemetry Hourly Rainfall (mm)"])
            d.columns = ["gauge", "time", "rain"]
            parts.append(d)
    r = pd.concat(parts, ignore_index=True)
    r["time"] = pd.to_datetime(r["time"], format="%d-%m-%Y %H:%M", errors="coerce")
    r = r.dropna(subset=["time"])
    r["date"] = r["time"].dt.normalize()
    daily = r.groupby(["gauge", "date"])["rain"].sum().clip(lower=0).rename("rain_mm").reset_index()
    return daily


def build_fire_dataset(raw_dir: Path) -> FireDataset:
    fires = load_fire_labels(raw_dir)
    gauge = load_gauge_daily_rain(raw_dir)

    # gauge coordinates (nearest-gauge assignment per cell)
    coords = []
    for name in RAIN_FILES:
        f = raw_dir / "tinyml" / name
        if not f.exists():
            continue
        c = pd.read_csv(f, usecols=["Station", "Latitude", "Longitude"]).drop_duplicates("Station")
        c.columns = ["gauge", "lat", "lon"]
        coords.append(c)
    gcoord = pd.concat(coords, ignore_index=True).drop_duplicates("gauge")

    dates = pd.date_range("2021-01-08", "2025-12-31", freq="D")
    n_lat = int((LAT1 - LAT0) / CELL) + 1
    n_lon = int((LON1 - LON0) / CELL) + 1
    cells = pd.MultiIndex.from_product(
        [range(n_lat), range(n_lon), dates], names=["lat_cell", "lon_cell", "date"]
    )
    df = pd.DataFrame(index=cells).reset_index()

    # label
    lab = (fires.assign(date=fires.acq_date.dt.normalize())
                .groupby(["lat_cell", "lon_cell", "date"]).size().rename("fire_px"))
    df = df.merge(lab.reset_index(), on=["lat_cell", "lon_cell", "date"], how="left")
    df["fire_px"] = df["fire_px"].fillna(0)
    df["label"] = (df["fire_px"] > 0).astype("int8")
    df["lat"] = LAT0 + (df.lat_cell + 0.5) * CELL
    df["lon"] = LON0 + (df.lon_cell + 0.5) * CELL

    # nearest gauge per cell
    lat_cells = sorted(df.lat_cell.unique())
    lon_cells = sorted(df.lon_cell.unique())
    ga = gcoord.dropna(subset=["lat", "lon"])
    cell_gauge = {}
    for la in lat_cells:
        clat = LAT0 + (la + 0.5) * CELL
        for lo in lon_cells:
            clon = LON0 + (lo + 0.5) * CELL
            d2 = (ga.lat - clat) ** 2 + (ga.lon - clon) ** 2
            cell_gauge[(la, lo)] = ga.loc[d2.idxmin(), "gauge"]
    df["gauge"] = [cell_gauge[(a, b)] for a, b in zip(df.lat_cell, df.lon_cell)]

    # causal rain features from the assigned gauge
    g = gauge.rename(columns={"rain_mm": "rain"})
    df = df.merge(g, on=["gauge", "date"], how="left")
    df["rain"] = df["rain"].fillna(0.0)
    df = df.sort_values(["lat_cell", "lon_cell", "date"]).reset_index(drop=True)
    grp = df.groupby(["lat_cell", "lon_cell"], sort=False)
    df["rain_7d"] = grp["rain"].transform(lambda s: s.rolling(7, min_periods=1).sum()).round(2)
    df["rain_30d"] = grp["rain"].transform(lambda s: s.rolling(30, min_periods=1).sum()).round(2)
    # dry spell: days since last rain > 1 mm (causal)
    dry = np.zeros(len(df), dtype=np.int32)
    wet = (df["rain"].to_numpy() > 1.0)
    key = df[["lat_cell", "lon_cell"]].to_numpy()
    counter = np.zeros(len(df), dtype=np.int32)
    prev_key = None
    prev_cnt = 0
    for i in range(len(df)):
        k = key[i]
        if prev_key is None or (k != prev_key).any():
            prev_key = k
            prev_cnt = 0
        prev_cnt = 0 if wet[i] else prev_cnt + 1
        counter[i] = prev_cnt
    df["dry_spell"] = counter

    # seasonality
    doy = df["date"].dt.dayofyear
    month = df["date"].dt.month
    df["month_sin"] = np.sin(2 * np.pi * month / 12).round(4)
    df["month_cos"] = np.cos(2 * np.pi * month / 12).round(4)
    df["doy_sin"] = np.sin(2 * np.pi * doy / 365.25).round(4)
    df["doy_cos"] = np.cos(2 * np.pi * doy / 365.25).round(4)

    keep = list(dict.fromkeys(
        ["lat_cell", "lon_cell", "date", "lat", "lon", "gauge", "rain"] + FEATURES + ["fire_px", "label"]
    ))
    df = df[keep]
    meta = {
        "bbox": [LAT0, LAT1, LON0, LON1],
        "cell_deg": CELL,
        "cells": int(df.groupby(["lat_cell", "lon_cell"]).ngroups),
        "rows": int(len(df)),
        "positives": int(df.label.sum()),
        "dates": [str(dates.min().date()), str(dates.max().date())],
    }
    return FireDataset(df=df, meta=meta)
