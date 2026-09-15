import type { RasterSourceSpecification, StyleSpecification } from "maplibre-gl";

/**
 * Tile sources for the SentinelGrid response map. All sources below are
 * keyless and free to use with attribution; no credentials are embedded.
 */

export const ESRI_ATTRIBUTION = "Esri, Maxar, Earthstar Geographics";
export const OSM_ATTRIBUTION = "&copy; OpenStreetMap contributors";
export const EOX_ATTRIBUTION =
  "Sentinel-2 cloudless by EOX IT Services (contains modified Copernicus Sentinel data)";

export type MapMode = "satellite" | "dark" | "terrain" | "local";

const SATELLITE_TILES = [
  // Esri World Imagery — realistic global satellite basemap.
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
];

// Keyless fallback if Esri is ever unreachable; swap tiles when needed.
export const FALLBACK_SATELLITE_TILES = [
  "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/{z}/{y}/{x}.jpg",
];

const LABELS_TILES = [
  // Place names / boundaries as a subtle reference overlay.
  "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
];

const DARK_TILES = ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"];

// Keyless, free dark-friendly fallbacks if tile.openstreetmap.org is
// unreachable from the operator's network.
const DARK_FALLBACK_TILES = [
  "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/{z}/{y}/{x}.jpg",
];

// Real global elevation (Terrarium encoding) for the 3D terrain mode.
export const TERRAIN_DEM_TILES = [
  "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png",
];

function rasterSource(
  tiles: string[],
  attribution: string,
  maxzoom?: number
): RasterSourceSpecification {
  return {
    type: "raster",
    tiles,
    tileSize: 256,
    maxzoom: maxzoom ?? 19,
    attribution,
  };
}

export function buildMapStyle(mode: MapMode): StyleSpecification {
  if (mode === "local") {
    // Fully offline vector basemap — no raster tile requests. Layers are
    // added at runtime by the consuming component.
    return { version: 8, sources: {}, layers: [] };
  }
  if (mode === "dark") {
    // Rendered light, flipped to SentinelGrid dark via a CSS filter on the
    // canvas (see .map-mode-dark in globals.css).
    return {
      version: 8,
      sources: {
        "sg-base": rasterSource([...DARK_TILES, ...DARK_FALLBACK_TILES], OSM_ATTRIBUTION, 18),
      },
      layers: [
        { id: "sg-base", type: "raster", source: "sg-base", paint: { "raster-opacity": 1 } },
      ],
    };
  }

  // Satellite and terrain share the imagery basemap; terrain adds a DEM
  // source + setTerrain at runtime (see HazardMap style.load handler).
  return {
    version: 8,
    sources: {
      "sg-satellite": rasterSource(SATELLITE_TILES, ESRI_ATTRIBUTION),
      "sg-labels": rasterSource(LABELS_TILES, ESRI_ATTRIBUTION, 18),
    },
    layers: [
      {
        id: "sg-imagery",
        type: "raster",
        source: "sg-satellite",
        paint: { "raster-opacity": 1, "raster-saturation": 0.05, "raster-contrast": 0.05 },
      },
      {
        id: "sg-labels",
        type: "raster",
        source: "sg-labels",
        paint: { "raster-opacity": 0.85 },
      },
    ],
  };
}

/**
 * Approximate circle polygon around a node. The risk radius is a declared
 * visualization convention (not a scientifically modeled hazard extent) —
 * it communicates relative urgency at a glance.
 */
export function circlePolygon(
  lng: number,
  lat: number,
  radiusKm: number,
  points = 64
): {
  type: "Feature";
  properties: Record<string, unknown>;
  geometry: { type: "Polygon"; coordinates: number[][][] };
} {
  const coords: number[][] = [];
  const distX = radiusKm / (111.32 * Math.cos((lat * Math.PI) / 180));
  const distY = radiusKm / 110.574;
  for (let i = 0; i < points; i++) {
    const theta = (i / points) * (2 * Math.PI);
    coords.push([lng + distX * Math.cos(theta), lat + distY * Math.sin(theta)]);
  }
  coords.push(coords[0]);
  return {
    type: "Feature",
    properties: {},
    geometry: { type: "Polygon", coordinates: [coords] },
  };
}
