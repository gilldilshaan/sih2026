"""Pydantic request/response schemas for the inference service."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field, field_validator


class TelemetryReading(BaseModel):
    """One hourly sensor sample from a station."""

    timestamp: datetime
    water_level: float | None = Field(default=None, description="River water level (m), gauge reading")
    rainfall: float | None = Field(default=None, ge=0, description="Hourly rainfall (mm)")
    discharge: float | None = Field(default=None, ge=0, description="River discharge (m³/s)")
    temperature: float | None = Field(default=None, description="Air temperature (°C) — accepted, unused by the flood model")
    humidity: float | None = Field(default=None, ge=0, le=100, description="Relative humidity (%) — accepted, unused by the flood model")

    @field_validator("water_level", "rainfall", "discharge", "temperature", "humidity")
    @classmethod
    def reject_non_finite(cls, v: float | None) -> float | None:
        if v is not None and v != v:  # NaN check (inf rejected by range guards where present)
            raise ValueError("value must not be NaN")
        return v


class PredictRequest(BaseModel):
    """Realistic environmental sensor payload.

    Either provide `readings` (preferred — a recent hourly window) or the
    current `water_level` / `rainfall` values directly. Unknown stations are
    scored with a dataset-median label threshold and flagged.
    """

    station_id: str = Field(min_length=1, description="CWC station identifier, e.g. FLOOD-01 or 'Adityapur'")
    timestamp: datetime | None = Field(default=None, description="Current observation time (defaults to now, UTC)")
    water_level: float | None = Field(default=None, description="Current river water level (m)")
    rainfall: float | None = Field(default=None, ge=0, description="Current hourly rainfall (mm)")
    temperature: float | None = None
    humidity: float | None = None
    datum: float | None = Field(default=None, description="Gauge-zero override (m above MSL); defaults to the station registry value")
    stage_threshold: float | None = Field(default=None, description="Label-threshold override (m above gauge zero)")
    readings: list[TelemetryReading] = Field(default_factory=list, description="Recent hourly window used to derive lags/rolling features")

    @field_validator("station_id")
    @classmethod
    def strip_station(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("station_id must not be empty")
        return v


class PredictResponse(BaseModel):
    station_id: str
    prediction: str
    risk_level: str
    risk_score: float
    probabilities: dict[str, float]
    threshold_used: float
    timestamp: str
    model_version: str
    model_name: str
    station_known: bool
    horizon_hours: int
    features_imputed: list[str]
    history_hours: int


class HealthResponse(BaseModel):
    status: str
    model_loaded: bool
    model_version: str
    model_name: str
    inference_ready: bool
    stations_registered: int
    feature_count: int
    artifact_dir: str


class ErrorResponse(BaseModel):
    error: str
    detail: str | None = None


class StationInfo(BaseModel):
    station_id: str
    state: str | None = None
    river: str | None = None
    basin: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    gauge_datum_m: float | None = None
    label_threshold_m: float | None = None
    label_trained: bool


class StationsResponse(BaseModel):
    count: int
    stations: list[StationInfo]
