"""ESP32 telemetry ingestion contract (additive — does not touch /predict).

Smart nodes POST their full sensor frame here; the service validates it,
routes each hazard stream to its engine, and — for flood — scores through the
SAME trained model that powers POST /predict. Non-flood hazards use honest
rule/threshold engines (never presented as AI models).

Every accepted frame is also recorded in an in-memory ledger so the dashboard
can report REAL telemetry state (which nodes are actually receiving frames and
when) without inventing live data. The ledger is NOT durable — it resets on
service restart — and is explicitly labeled as such on the API.

Contract (see CONTRACTS.md §6):
    POST /v1/ingest/telemetry
    {
      "node_id": "JH-FLD-001",
      "timestamp": "2026-08-29T06:00:00Z",
      "location": {"lat": 22.8156, "lng": 86.2161},
      "sensors": {"water_level": 5.31, "rainfall": 12.4, ...}
    }
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Optional

from fastapi import APIRouter, Request
from pydantic import BaseModel, Field, field_validator

from app.schemas import PredictRequest, TelemetryReading

router = APIRouter(prefix="/v1/ingest", tags=["ingest"])


class GeoLocation(BaseModel):
    lat: float
    lng: float


class SensorFrame(BaseModel):
    """One ESP32 sensor snapshot. Every channel is optional — the router only
    evaluates hazards whose sensors are present (gaps stay gaps)."""

    water_level: Optional[float] = Field(default=None, description="Gauge reading, m above MSL (station datum subtracted server-side)")
    rainfall: Optional[float] = Field(default=None, ge=0, description="mm/h")
    temperature: Optional[float] = None
    humidity: Optional[float] = Field(default=None, ge=0, le=100)
    pm25: Optional[float] = Field(default=None, ge=0, description="µg/m³")
    smoke: Optional[float] = Field(default=None, ge=0, description="gas/smoke index, ppm")
    gas: Optional[float] = Field(default=None, ge=0)
    soil_moisture: Optional[float] = Field(default=None, ge=0, le=100, description="% saturation")
    vibration: Optional[float] = Field(default=None, ge=0, description="mm/s RMS")

    @field_validator("water_level", "rainfall", "temperature", "humidity", "pm25", "smoke", "gas", "soil_moisture", "vibration")
    @classmethod
    def reject_non_finite(cls, v: Optional[float]) -> Optional[float]:
        if v is not None and v != v:  # NaN
            raise ValueError("sensor values must not be NaN")
        return v

    def any_present(self) -> bool:
        return any(v is not None for v in self.model_dump().values())


class EspIngestRequest(BaseModel):
    node_id: str = Field(min_length=1)
    timestamp: Optional[datetime] = None
    location: Optional[GeoLocation] = None
    sensors: SensorFrame
    """Optional buffered hourly history — nodes store this locally and attach
    it on alert. Without a window the flood model scores cold-start (lag/roll
    features median-imputed), so sustained risk needs `recent`."""
    recent: list[TelemetryReading] = Field(default_factory=list, description="Buffered hourly history (oldest first)")

    @field_validator("node_id")
    @classmethod
    def strip_node(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("node_id must not be empty")
        return v


class RouteResult(BaseModel):
    engine: str
    scored: bool
    detail: Optional[str] = None
    severity: Optional[str] = None
    prediction: Optional[dict[str, Any]] = None  # full PredictResponse for flood


class IngestResponse(BaseModel):
    node_id: str
    received_at: str
    routes: dict[str, RouteResult]


# Pilot node → trained CWC station mapping (registry datum handled server-side).
NODE_STATION_MAP: dict[str, str] = {
    "JH-FLD-001": "Jamshedpur",
}

# ── Telemetry ledger (in-memory; resets on restart) ─────────────────────────
# Records WHAT HAS ACTUALLY BEEN POSTED — nothing is fabricated. The dashboard
# uses this to distinguish "CONFIGURED / AWAITING TELEMETRY" from
# "RECEIVING TELEMETRY" per node.
_LEDGER: dict[str, dict] = {}
_TOTAL_FRAMES = 0
_FRAME_CAP = 4096


def _record_frame(node_id: str, payload: EspIngestRequest, routes: dict, received_at: str) -> None:
    """Append one accepted ingest frame to the in-memory ledger (never throws;
    ingestion must not fail because the ledger broke)."""
    global _TOTAL_FRAMES
    try:
        s = payload.sensors
        last = _LEDGER.get(node_id)
        if last is None:
            last = {
                "node_id": node_id,
                "frames": 0,
                "first_received_at": received_at,
                "last_received_at": received_at,
                "last_timestamp": payload.timestamp.isoformat() if payload.timestamp else None,
                "last_frame": None,
                "last_severity": {},
                "last_flood_risk_score": None,
            }
            _LEDGER[node_id] = last
        last["frames"] += 1
        last["last_received_at"] = received_at
        if payload.timestamp is not None:
            last["last_timestamp"] = payload.timestamp.isoformat()
        last["last_frame"] = {
            "timestamp": payload.timestamp.isoformat() if payload.timestamp else received_at,
            "water_level": s.water_level,
            "rainfall": s.rainfall,
            "temperature": s.temperature,
            "humidity": s.humidity,
            "pm25": s.pm25,
            "smoke": s.smoke,
            "gas": s.gas,
            "soil_moisture": s.soil_moisture,
            "vibration": s.vibration,
        }
        for hazard, r in routes.items():
            if r.scored and r.severity is not None:
                last["last_severity"][hazard] = r.severity
        flood = routes.get("flood")
        if flood and flood.scored and flood.prediction:
            last["last_flood_risk_score"] = flood.prediction.get("risk_score")
        _TOTAL_FRAMES += 1
        if _TOTAL_FRAMES > _FRAME_CAP:  # defensive bound only
            _LEDGER.clear()
    except Exception:  # noqa: BLE001 — ledger is best-effort diagnostics
        pass


@router.get("/telemetry/state")
def telemetry_state() -> dict:
    """Read-only telemetry state: which nodes have ACTUALLY POSTED frames since
    the service started, and their last frame/severity. Absence is truth:
    a registered node that never posted a frame is simply not listed (the UI
    then shows CONFIGURED / AWAITING TELEMETRY)."""
    nodes = {nid: dict(v) for nid, v in _LEDGER.items()}
    for v in nodes.values():
        v["last_severity"] = dict(v.get("last_severity") or {})
    return {
        "engine": "INGEST_LEDGER (in-memory)",
        "note": "in-memory since service start — not durable, resets on restart",
        "total_frames_received": _TOTAL_FRAMES,
        "nodes_receiving": sorted(nodes.keys()),
        "nodes": nodes,
    }


def _route_flood(node_id: str, sensors: SensorFrame, recent: list, req: Request) -> RouteResult:
    model = getattr(req.app.state, "model", None)
    ready = getattr(req.app.state, "ready", False)
    if not ready or model is None:
        return RouteResult(engine="AI_MODEL_ACTIVE", scored=False,
                           detail="inference service degraded")
    if sensors.water_level is None and sensors.rainfall is None:
        return RouteResult(engine="AI_MODEL_ACTIVE", scored=False,
                           detail="no flood sensors in frame")

    station = NODE_STATION_MAP.get(node_id, node_id)
    now = datetime.now(timezone.utc)
    readings = list(recent)
    readings.append(
        TelemetryReading(
            timestamp=now,
            water_level=sensors.water_level,
            rainfall=sensors.rainfall,
            temperature=sensors.temperature,
            humidity=sensors.humidity,
        )
    )
    pred_req = PredictRequest(
        station_id=station,
        timestamp=now,
        readings=readings,
    )
    # Reuse the exact production path (same validation + scoring + bands).
    from app.main import predict as predict_endpoint

    response = predict_endpoint(pred_req)
    return RouteResult(
        engine="AI_MODEL_ACTIVE",
        scored=True,
        detail=("trained model · station_known=%s" % response.station_known),
        severity=response.risk_level,
        prediction=response.model_dump(),
    )


def _route_fire(s: SensorFrame) -> RouteResult:
    """EDGE RULE ENGINE — deterministic fire-weather thresholds."""
    if s.temperature is None and s.smoke is None and s.humidity is None:
        return RouteResult(engine="EDGE_RULE_ENGINE", scored=False,
                           detail="no fire sensors in frame")
    temp = s.temperature if s.temperature is not None else 0.0
    rh = s.humidity if s.humidity is not None else 100.0
    smoke = s.smoke if s.smoke is not None else 0.0
    if smoke >= 500:
        sev, detail = "CRITICAL", f"smoke index {smoke} ppm — active combustion signature"
    elif temp >= 38 and rh <= 35:
        sev, detail = "HIGH", f"fire weather: {temp}°C / RH {rh}% — dry conditions"
    elif smoke >= 100:
        sev, detail = "MEDIUM", f"smoke index {smoke} ppm above ambient"
    else:
        sev, detail = "LOW", "no fire signature"
    return RouteResult(engine="EDGE_RULE_ENGINE", scored=True, severity=sev, detail=detail)


def _route_air(s: SensorFrame) -> RouteResult:
    """THRESHOLD ANALYSIS — PM2.5 bands (CPCB 24h: 60/90 µg/m³)."""
    if s.pm25 is None:
        return RouteResult(engine="THRESHOLD_ANALYSIS", scored=False,
                           detail="no air sensors in frame")
    if s.pm25 >= 90:
        sev, detail = "HIGH", f"PM2.5 {s.pm25} µg/m³ — unhealthy"
    elif s.pm25 >= 60:
        sev, detail = "MEDIUM", f"PM2.5 {s.pm25} µg/m³ — unhealthy for sensitive groups"
    else:
        sev, detail = "LOW", f"PM2.5 {s.pm25} µg/m³ — acceptable"
    return RouteResult(engine="THRESHOLD_ANALYSIS", scored=True, severity=sev, detail=detail)


def _route_industrial(s: SensorFrame) -> RouteResult:
    """ANOMALY DETECTION — gas/smoke index vs site baseline (demo thresholds)."""
    idx = s.smoke if s.smoke is not None else s.gas
    if idx is None:
        return RouteResult(engine="ANOMALY_DETECTION", scored=False,
                           detail="no industrial sensors in frame")
    if idx >= 600:
        sev, detail = "CRITICAL", f"gas/smoke index {idx} ppm — far above baseline"
    elif idx >= 350:
        sev, detail = "HIGH", f"gas/smoke index {idx} ppm — well above baseline"
    elif idx >= 250:
        sev, detail = "MEDIUM", f"gas/smoke index {idx} ppm — above 7-day baseline"
    else:
        sev, detail = "LOW", f"gas/smoke index {idx} ppm — within baseline"
    return RouteResult(engine="ANOMALY_DETECTION", scored=True, severity=sev, detail=detail)


def _route_landslide(s: SensorFrame) -> RouteResult:
    """GEO THRESHOLDS — soil saturation + triggering rainfall (demo)."""
    if s.soil_moisture is None and s.rainfall is None:
        return RouteResult(engine="GEO_THRESHOLDS", scored=False,
                           detail="no geotechnical sensors in frame")
    soil = s.soil_moisture if s.soil_moisture is not None else 0.0
    rain = s.rainfall if s.rainfall is not None else 0.0
    if soil >= 48 and rain >= 10:
        sev, detail = "CRITICAL", f"soil {soil}% saturated with {rain} mm/h rain"
    elif soil >= 44 and rain >= 5:
        sev, detail = "HIGH", f"soil {soil}% with {rain} mm/h — approaching saturation"
    elif soil >= 40:
        sev, detail = "MEDIUM", f"soil {soil}% — elevated, stable"
    else:
        sev, detail = "LOW", f"soil {soil}% — stable"
    return RouteResult(engine="GEO_THRESHOLDS", scored=True, severity=sev, detail=detail)


@router.post("/telemetry", response_model=IngestResponse)
def ingest_telemetry(payload: EspIngestRequest, request: Request) -> IngestResponse:
    if not payload.sensors.any_present():
        from fastapi import HTTPException

        raise HTTPException(status_code=400, detail="sensors frame carries no values")

    s = payload.sensors
    routes = {
        "flood": _route_flood(payload.node_id, s, payload.recent, request),
        "fire": _route_fire(s),
        "air_quality": _route_air(s),
        "industrial": _route_industrial(s),
        "landslide": _route_landslide(s),
    }
    received_at = datetime.now(timezone.utc).isoformat()
    _record_frame(payload.node_id, payload, routes, received_at)
    return IngestResponse(
        node_id=payload.node_id,
        received_at=received_at,
        routes=routes,
    )
