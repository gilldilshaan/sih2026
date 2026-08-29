"""CWC telemetry loaders.

All CWC telemetry exports share a station-metadata schema and differ only in
the measurement column. Loaders normalise every file to:

    station, state, district, river, basin, lat, lon, datum, time, value

`datum` is `RL_of_zeroGauge` (gauge zero in metres above mean sea level) so
that *stage above gauge zero* can be derived: stage = value - datum.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd

STATION_COLS = {
    "station": "Station",
    "state": "State",
    "district": "District",
    "river": "River",
    "basin": "Basin",
    "lat": "Latitude",
    "lon": "Longitude",
}

RAIN_VALUE_COL = "Telemetry Hourly Rainfall (mm)"
WL_VALUE_COL = "River Water Level Telemetry Hourly (meter)"
DISCHARGE_VALUE_COL = "Telemetry Hourly River Water Discharge (m3/sec)"
TIME_COL = "Data Acquisition Time"
DATUM_COL = "RL_of_zeroGauge"


def _read_cwc(path: Path, value_col: str, time_format: str) -> pd.DataFrame:
    usecols = list(STATION_COLS.values()) + [TIME_COL, value_col] + (
        [DATUM_COL] if value_col == WL_VALUE_COL else []
    )
    df = pd.read_csv(path, usecols=usecols, low_memory=False)
    df = df.rename(
        columns={
            **{v: k for k, v in STATION_COLS.items()},
            TIME_COL: "time",
            value_col: "value",
            DATUM_COL: "datum",
        }
    )
    df["time"] = pd.to_datetime(df["time"], format=time_format, errors="coerce")
    df["value"] = pd.to_numeric(df["value"], errors="coerce")
    for col in ("lat", "lon", "datum"):
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce")
    df = df.dropna(subset=["time"]).sort_values("time", kind="mergesort").reset_index(drop=True)
    return df


def load_rainfall(path: Path, time_format: str = "%d-%m-%Y %H:%M") -> pd.DataFrame:
    """Hourly telemetry rainfall (mm) for one state file."""
    return _read_cwc(path, RAIN_VALUE_COL, time_format)


def load_water_level(path: Path, time_format: str = "%d-%m-%Y %H:%M") -> pd.DataFrame:
    """Hourly telemetry river water level (m) for one basin file.

    Adds `stage` = value - datum (water level above gauge zero) when the
    datum column is available; stage is the physically comparable signal
    across stations inside a basin.
    """
    df = _read_cwc(path, WL_VALUE_COL, time_format)
    if "datum" in df.columns:
        df["stage"] = df["value"] - df["datum"].fillna(0.0)
    else:
        df["stage"] = df["value"]
    return df


def load_discharge(path: Path, time_format: str = "%d-%m-%Y %H:%M") -> pd.DataFrame:
    """Hourly telemetry discharge (m3/s) for one state file."""
    return _read_cwc(path, DISCHARGE_VALUE_COL, time_format)


def count_rows_fast(path: Path) -> int:
    """Row count without loading the file (newline count, minus header)."""
    with open(path, "rb") as fh:
        return max(sum(chunk.count(b"\n") for chunk in iter(lambda: fh.read(1 << 20), b"")) - 1, 0)


def station_summary(df: pd.DataFrame) -> pd.DataFrame:
    """Per-station overview: rows, time range, missing values, coordinates."""
    agg = df.groupby("station", dropna=False).agg(
        rows=("time", "size"),
        start=("time", "min"),
        end=("time", "max"),
        missing=("value", lambda s: float(s.isna().mean())),
        lat=("lat", "first"),
        lon=("lon", "first"),
    )
    if "datum" in df.columns:
        agg["datum"] = df.groupby("station", dropna=False)["datum"].first()
    return agg.reset_index()
