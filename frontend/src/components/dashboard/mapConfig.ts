import type { RasterSourceSpecification, StyleSpecification } from "maplibre-gl";
import { JHARKHAND_OUTLINE } from "@/lib/geo/network";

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

/** Pilot district centroids + approximate boundaries for the offline basemap.
    Illustrative cartography (not surveyed), so the local map reads like a real
    operational grid without any raster tile requests. */
export const PILOT_DISTRICTS: { id: string; label: string; centroid: [number, number]; ring: [number, number][] }[] = [
  {
    id: "east-singhbhum",
    label: "EAST SINGHBHUM",
    centroid: [86.2, 22.6],
    ring: [
      [85.75, 22.55], [85.9, 22.72], [86.05, 22.9], [86.25, 22.98],
      [86.45, 22.86], [86.5, 22.62], [86.38, 22.38], [86.12, 22.32],
      [85.88, 22.38],
    ],
  },
  {
    id: "ranchi",
    label: "RANCHI",
    centroid: [85.35, 23.45],
    ring: [
      [85.0, 23.2], [85.1, 23.6], [85.45, 23.78], [85.78, 23.68],
      [85.82, 23.35], [85.62, 23.08], [85.28, 23.05],
    ],
  },
  {
    id: "dhanbad",
    label: "DHANBAD",
    centroid: [86.35, 23.9],
    ring: [
      [86.1, 23.72], [86.22, 23.95], [86.5, 24.02], [86.7, 23.9],
      [86.68, 23.68], [86.42, 23.6],
    ],
  },
  {
    id: "bokaro",
    label: "BOKARO",
    centroid: [86.15, 23.72],
    ring: [
      [86.0, 23.58], [86.14, 23.72], [86.34, 23.76], [86.44, 23.6],
      [86.28, 23.48],
    ],
  },
];

/** Major settlements for the offline basemap town layer. */
export const PILOT_TOWNS: { name: string; lat: number; lng: number }[] = [
  { name: "Jamshedpur", lng: 86.216, lat: 22.806 },
  { name: "Ghatshila", lng: 86.47, lat: 22.59 },
  { name: "Chaibasa", lng: 85.8, lat: 22.55 },
  { name: "Ranchi", lng: 85.322, lat: 23.36 },
  { name: "Bokaro", lng: 86.12, lat: 23.67 },
  { name: "Dhanbad", lng: 86.43, lat: 23.79 },
];

export function buildMapStyle(mode: MapMode): StyleSpecification {
  if (mode === "local") {
    // Fully offline vector basemap — zero raster tile requests. Everything is
    // painted from local GeoJSON so the map is never a blank canvas.
    const districtFeatures = PILOT_DISTRICTS.map((d) => ({
      type: "Feature" as const,
      properties: { name: d.label },
      geometry: { type: "Polygon" as const, coordinates: [[...d.ring, d.ring[0]]] },
    }));
    const townFeatures = PILOT_TOWNS.map((t) => ({
      type: "Feature" as const,
      properties: { name: t.name },
      geometry: { type: "Point" as const, coordinates: [t.lng, t.lat] },
    }));
    return {
      version: 8,
      sources: {
        "sg-state-fill": {
          type: "geojson",
          data: {
            type: "FeatureCollection",
            features: [
              {
                type: "Feature",
                properties: {},
                geometry: {
                  type: "Polygon",
                  coordinates: [[...JHARKHAND_OUTLINE, JHARKHAND_OUTLINE[0]]],
                },
              },
            ],
          },
        },
        "sg-districts": {
          type: "geojson",
          data: { type: "FeatureCollection", features: districtFeatures },
        },
        "sg-towns": {
          type: "geojson",
          data: { type: "FeatureCollection", features: townFeatures },
        },
        "sg-road-hint": {
          type: "geojson",
          data: {
            type: "FeatureCollection",
            features: [
              {
                type: "Feature",
                properties: {},
                geometry: {
                  type: "LineString",
                  coordinates: [
                    [85.35, 23.45], [85.9, 22.9], [86.216, 22.806], [86.47, 22.59],
                  ],
                },
              },
              {
                type: "Feature",
                properties: {},
                geometry: {
                  type: "LineString",
                  coordinates: [[86.216, 22.806], [86.12, 23.67], [86.43, 23.79]],
                },
              },
            ],
          },
        },
      },
      layers: [
        { id: "sg-paper", type: "background", paint: { "background-color": "#0a100e" } },
        {
          id: "sg-state-fill",
          type: "fill",
          source: "sg-state-fill",
          paint: { "fill-color": "#12281f", "fill-opacity": 0.55 },
        },
        {
          id: "sg-district-fill",
          type: "fill",
          source: "sg-districts",
          paint: { "fill-color": "#163327", "fill-opacity": 0.5 },
        },
        {
          id: "sg-district-line",
          type: "line",
          source: "sg-districts",
          paint: {
            "line-color": "#7dd3a8",
            "line-opacity": 0.12,
            "line-width": 0.7,
            "line-dasharray": [2, 3],
          },
        },
        {
          id: "sg-road-hint",
          type: "line",
          source: "sg-road-hint",
          paint: {
            "line-color": "#ffffff",
            "line-opacity": 0.05,
            "line-width": 1,
            "line-dasharray": [1, 4],
          },
        },
        {
          id: "sg-towns-dot",
          type: "circle",
          source: "sg-towns",
          paint: {
            "circle-color": "#a7f3d0",
            "circle-radius": 2,
            "circle-opacity": 0.75,
            "circle-stroke-color": "#0a100e",
            "circle-stroke-width": 0.6,
          },
        },
      ],
    };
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
