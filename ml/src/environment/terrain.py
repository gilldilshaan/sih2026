"""Static terrain features (elevation/slope) from AWS terrarium tiles.

Source: AWS Terrain Tiles (Open Data) — the same keyless terrarium DEM the
SentinelGrid map uses in terrain mode. Zoom 9 (~300 m/px at this latitude).
Method: per 0.1° grid cell, sample a 5×5 lattice of pixels; features =
elevation_mean, elevation_min, elevation_max, slope_deg (arctan of the max
adjacent-sample elevation gradient). Static features — no causality concerns.

Outputs:
  ml/data/environment/terrain_fire_grid.parquet   (lat_cell, lon_cell → elevation/slope)
  ml/data/environment/terrain_stations.parquet    (CWC stations → elevation/slope)
"""

from __future__ import annotations

import io
import math
from pathlib import Path

import numpy as np
import pandas as pd
from PIL import Image

LAT0, LAT1, LON0, LON1 = 21.95, 25.35, 83.30, 87.95
CELL = 0.1
Z = 9
N = 2 ** Z
CACHE = Path(__file__).resolve().parents[2] / "data" / "environment" / "terrain_tiles_z9"

TILE_CACHE: dict[tuple[int, int], np.ndarray] = {}


def _deg2tile(lat: float, lon: float) -> tuple[float, float]:
    xf = (lon + 180.0) / 360.0 * N
    lat_r = math.radians(lat)
    yf = (1.0 - math.asinh(math.tan(lat_r)) / math.pi) / 2.0 * N
    return xf, yf


def _tile_pixels(tx: int, ty: int) -> np.ndarray:
    if tx in TILE_CACHE:
        return TILE_CACHE[(tx, ty)]
    CACHE.mkdir(parents=True, exist_ok=True)
    f = CACHE / f"{Z}_{tx}_{ty}.png"
    if not f.exists():
        url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{tx}/{ty}.png"
        with urllib_request(url) as r:
            f.write_bytes(r.read())
    img = np.asarray(Image.open(io.BytesIO(f.read_bytes())), dtype=np.float64)
    elev = img[:, :, 0] * 256 + img[:, :, 1] + img[:, :, 2] / 256 - 32768
    TILE_CACHE[(tx, ty)] = elev
    return elev


def urllib_request(url: str):
    import urllib.request
    return urllib.request.urlopen(url, timeout=60)


def elevation_at(lat: float, lon: float) -> float:
    xf, yf = _deg2tile(lat, lon)
    tx, ty = int(xf), int(yf)
    elev = _tile_pixels(tx, ty)
    px = (xf - tx) * 256
    py = (yf - ty) * 256
    return float(elev[int(py), int(px)])


def cell_terrain(clat: float, clon: float) -> dict:
    """Sample a 5×5 lattice across one 0.1° cell."""
    offs = np.linspace(-0.04, 0.04, 5)
    pts = []
    for dlat in offs:
        for dlon in offs:
            try:
                pts.append(elevation_at(clat + dlat, clon + dlon))
            except Exception:
                continue
    if not pts:
        return {}
    a = np.array(pts).reshape(5, 5)
    mean = float(a.mean())
    rng = float(a.max() - a.min())
    # max gradient between adjacent lattice points (~275 m apart)
    gy = np.abs(np.diff(a, axis=0)).max() / (20000 * math.cos(math.radians(clat))) * 100
    gx = np.abs(np.diff(a, axis=1)).max() / 20000 * 100
    slope_deg = float(math.degrees(math.atan(max(gy, gx))))
    return {"elevation_mean_m": round(mean, 1), "elevation_min_m": round(float(a.min()), 1),
            "elevation_max_m": round(float(a.max()), 1), "elevation_range_m": round(rng, 1),
            "slope_deg": round(slope_deg, 2)}


def main() -> int:
    out_dir = Path(__file__).resolve().parents[2] / "data" / "environment"
    out_dir.mkdir(parents=True, exist_ok=True)

    # fire grid cells (same indices as src/fire/dataset.py)
    rows = []
    n_lat = int((LAT1 - LAT0) / CELL) + 1
    n_lon = int((LON1 - LON0) / CELL) + 1
    for la in range(n_lat):
        for lo in range(n_lon):
            clat = LAT0 + (la + 0.5) * CELL
            clon = LON0 + (lo + 0.5) * CELL
            t = cell_terrain(clat, clon)
            if t:
                rows.append({"lat_cell": la, "lon_cell": lo, **t})
    df = pd.DataFrame(rows)
    df.to_parquet(out_dir / "terrain_fire_grid.parquet", index=False)
    print(f"terrain_fire_grid: {len(df)} cells "
          f"(elev {df.elevation_mean_m.min():.0f}–{df.elevation_mean_m.max():.0f} m, "
          f"slope {df.slope_deg.min():.1f}–{df.slope_deg.max():.1f}°)")

    # CWC stations
    import json
    reg = json.loads((Path(__file__).resolve().parents[3] / "backend" / "app" /
                      "station_registry.json").read_text(encoding="utf-8"))
    srows = []
    for s in reg["stations"]:
        lat, lon = s.get("latitude"), s.get("longitude")
        if lat is None or lon is None:
            continue
        t = cell_terrain(float(lat), float(lon))
        if t:
            srows.append({"station": s["station_id"], **t})
    sdf = pd.DataFrame(srows)
    sdf.to_parquet(out_dir / "terrain_stations.parquet", index=False)
    print(f"terrain_stations: {len(sdf)} stations")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
