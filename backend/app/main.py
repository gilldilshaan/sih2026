"""SentinelGrid inference service — FastAPI application.

Loads the trained flood model ONCE at startup and serves:
  POST /predict   — flood risk from station sensor data
  GET  /health    — service / model readiness
  GET  /stations  — registered station metadata

Run from backend/:
    .venv/Scripts/python -m uvicorn app.main:app --host 127.0.0.1 --port 8001
"""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app import predictor
from app.config import (
    DEFAULT_STAGE_THRESHOLD_M,
    LOG_LEVEL,
    artifacts_dir,
    cors_origins,
)
from app.schemas import (
    HealthResponse,
    PredictRequest,
    PredictResponse,
    StationsResponse,
    StationInfo,
)

logging.basicConfig(
    level=getattr(logging, LOG_LEVEL.upper(), logging.INFO),
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
logger = logging.getLogger("sentinelgrid.service")

HORIZON_HOURS = 6  # the trained model scores stage exceedance at t + 6 h

state: dict = {"model": None, "ready": False}


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        state["model"] = predictor.load_model(artifacts_dir(), DEFAULT_STAGE_THRESHOLD_M)
        state["ready"] = True
        app.state.model = state["model"]
        app.state.ready = True
        logger.info("inference service ready")
    except Exception:  # noqa: BLE001
        logger.exception("model load FAILED — service starts degraded (503 on /predict)")
        state["model"] = None
        state["ready"] = False
        app.state.model = None
        app.state.ready = False
    yield


app = FastAPI(
    title="SentinelGrid Inference Service",
    description="Edge-model flood risk scoring for the Environmental Intelligence Network. "
    "Loads the trained CWC-basin model artifacts at startup; predictions are fully offline.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins(),
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

# ESP32 telemetry ingestion (additive contract — see app/ingest.py, CONTRACTS.md §6)
from app.ingest import router as ingest_router  # noqa: E402

app.include_router(ingest_router)

# Fire-susceptibility intelligence (additive — trained ML, separate from the
# node rule engine; see app/fire.py, CONTRACTS.md §8)
from app.fire import router as fire_router  # noqa: E402

app.include_router(fire_router)

# Meta-Intelligence Layer (additive — trust/mesh/blind-spots/prioritization;
# see app/meta_intelligence/, CONTRACTS.md §9)
from app.meta_intelligence.router import router as meta_router  # noqa: E402

app.include_router(meta_router)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(status_code=500, content={"error": "internal_error",
                                                  "detail": "unexpected service error — see server logs"})


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    errors = [
        {"field": ".".join(str(loc) for loc in err.get("loc", [])[1:]), "message": err.get("msg", "")}
        for err in exc.errors()
    ]
    return JSONResponse(status_code=422, content={"error": "validation_error", "details": errors})


@app.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    model = state["model"]
    return HealthResponse(
        status="ok" if state["ready"] else "degraded",
        model_loaded=model is not None,
        model_version=model.model_version if model else "not loaded",
        model_name=model.model_name if model else "not loaded",
        inference_ready=state["ready"],
        stations_registered=len(model.stations) if model else 0,
        feature_count=len(model.feature_names) if model else 0,
        artifact_dir=str(artifacts_dir()),
    )


@app.get("/stations", response_model=StationsResponse)
def stations() -> StationsResponse:
    model = state["model"]
    if model is None:
        raise HTTPException(status_code=503, detail="model not loaded")
    infos = []
    for sid, info in model.stations.items():
        infos.append(StationInfo(
            station_id=sid, state=info.state, river=info.river, basin=info.basin,
            latitude=info.latitude, longitude=info.longitude,
            gauge_datum_m=info.datum if info.datum == info.datum else None,
            label_threshold_m=info.label_threshold, label_trained=info.label_trained,
        ))
    return StationsResponse(count=len(infos), stations=sorted(infos, key=lambda s: s.station_id))


@app.post("/predict", response_model=PredictResponse)
def predict(req: PredictRequest) -> PredictResponse:
    model = state["model"]
    if model is None or not state["ready"]:
        raise HTTPException(status_code=503, detail="model not loaded — service degraded")

    info = model.stations.get(req.station_id)
    station_known = info is not None and info.label_trained
    datum = req.datum if req.datum is not None else (info.datum if info else 0.0)
    stage_threshold = (
        req.stage_threshold if req.stage_threshold is not None
        else (info.label_threshold if info and info.label_threshold is not None
              else model.default_threshold)
    )

    # Assemble the telemetry window (hourly samples) for feature construction.
    readings: list[dict] = []
    for r in req.readings:
        stage = (r.water_level - datum) if r.water_level is not None else float("nan")
        readings.append({"time": r.timestamp, "stage": stage,
                         "rain": r.rainfall, "discharge": r.discharge})
    now = req.timestamp or datetime.now(timezone.utc)
    if req.water_level is not None:
        stage = req.water_level - datum
        readings.append({"time": now, "stage": stage,
                         "rain": req.rainfall, "discharge": float("nan")})
    if not readings:
        raise HTTPException(status_code=400, detail="provide `readings` and/or current `water_level`")

    for r in readings:
        if r["stage"] is not None and r["stage"] != r["stage"]:
            r["stage"] = float("nan")

    from app.features import build_inference_features

    features, history_hours = build_inference_features(
        readings, now.replace(tzinfo=None), HORIZON_HOURS
    )
    if not features:
        raise HTTPException(status_code=400, detail="no usable telemetry samples after processing")

    scored = predictor.score(model, features, station_known)

    logger.info(
        "predict station=%s risk=%.4f level=%s known=%s history_h=%d imputed=%d",
        req.station_id, scored["risk_score"], scored["risk_level"],
        station_known, history_hours, len(scored["features_imputed"]),
    )

    return PredictResponse(
        station_id=req.station_id,
        prediction=scored["prediction"],
        risk_level=scored["risk_level"],
        risk_score=scored["risk_score"],
        probabilities=scored["probabilities"],
        threshold_used=model.threshold,
        timestamp=datetime.now(timezone.utc).isoformat(),
        model_version=model.model_version,
        model_name=model.model_name,
        station_known=station_known,
        horizon_hours=HORIZON_HOURS,
        features_imputed=scored["features_imputed"],
        history_hours=history_hours,
    )


def scored_threshold(model) -> float:
    return model.threshold


__all__ = ["app"]
