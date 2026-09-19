"use client";

import { useEffect, useRef, useState } from "react";
import {
  FullscreenControl,
  GeoJSONSource,
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  Popup,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Alert, Node, Prediction, SensorReading, Severity } from "@/types/api";
import type { InferenceStatus } from "@/lib/api/inference";
import { bandToSeverity } from "@/lib/ui/levels";
import {
  buildMapStyle,
  circlePolygon,
  FALLBACK_SATELLITE_TILES,
  TERRAIN_DEM_TILES,
  type MapMode,
} from "./mapConfig";
import {
  ENGINE_LABEL,
  JHARKHAND_OUTLINE,
  RIVERS,
  findNode,
  type HazardEngine,
} from "@/lib/geo/network";

const SEVERITY_COLOR: Record<Severity, string> = {
  LOW: "#3ddc97",
  MEDIUM: "#fbbf24",
  HIGH: "#fb923c",
  CRITICAL: "#f87171",
};

const SEVERITY_LABEL: Record<Severity, string> = {
  LOW: "Normal",
  MEDIUM: "Watch",
  HIGH: "Warning",
  CRITICAL: "Critical",
};

const SEVERITY_RANK: Record<string, number> = {
  LOW: 0,
  MEDIUM: 1,
  HIGH: 2,
  CRITICAL: 3,
};

const OFFLINE_COLOR = "#5f6878";

/** Monospace glyph inside the marker diamond - no emoji. */
const TYPE_GLYPH: Record<string, string> = {
  flood: "W",
  fire: "F",
  air_quality: "A",
  industrial: "I",
  landslide: "S",
};

function engineFor(nodeId: string): HazardEngine | undefined {
  return findNode(nodeId)?.engine;
}

/** Risk-radius convention (indicative, not a modeled hazard extent).
    Sized to stay visible at regional/country overview zoom. */
const RADIUS_KM: Partial<Record<Severity, number>> = {
  MEDIUM: 30,
  HIGH: 55,
  CRITICAL: 90,
};

/** Telemetry channels shown in the popup, per station type. */
const TYPE_FIELDS: Record<string, { field: keyof SensorReading; label: string; unit: string }[]> = {
  flood: [
    { field: "water_level", label: "Stage (gauge zero)", unit: "m" },
    { field: "rainfall", label: "Rainfall", unit: "mm/h" },
  ],
  fire: [
    { field: "temperature", label: "Temperature", unit: "°C" },
    { field: "smoke_level", label: "Smoke", unit: "ppm" },
    { field: "humidity", label: "Humidity", unit: "%" },
  ],
  air_quality: [
    { field: "air_quality", label: "Air quality", unit: "AQI" },
    { field: "humidity", label: "Humidity", unit: "%" },
  ],
  industrial: [
    { field: "smoke_level", label: "Gas / smoke index", unit: "ppm" },
    { field: "temperature", label: "Temperature", unit: "°C" },
  ],
  landslide: [
    { field: "soil_moisture", label: "Soil moisture", unit: "%" },
    { field: "rainfall", label: "Rainfall", unit: "mm/h" },
  ],
};

interface HazardMapProps {
  nodes: any[];
  alerts?: Alert[];
  readings?: SensorReading[];
  predictions?: Prediction[];
  live?: boolean;
  simulation?: boolean;
  /** Live trained-model response — drives the primary gauge's marker, radius and popup. */
  ml?: InferenceStatus | null;
  /** The node whose telemetry the ML service is scoring. */
  mlNodeId?: string | null;
  /** Drilldown focus - eases the map when the breadcrumb changes region. */
  focus?: { lng: number; lat: number; zoom: number; key: number } | null;
  onNodeClick?: (nodeId: string) => void;
}

type LayersState = {
  nodes: boolean;
  alerts: boolean;
  radius: boolean;
  rivers: boolean;
  boundary: boolean;
};

const EMPTY_FC = { type: "FeatureCollection" as const, features: [] as any[] };

function severityOf(
  node: any,
  prediction?: Prediction,
  mlSeverity?: Severity | null
): { severity?: Severity; color: string } {
  // The live trained-model response wins over stale/local severities.
  const severity = (mlSeverity ?? prediction?.severity ?? node.predictedSeverity) as Severity | undefined;
  const color = severity
    ? SEVERITY_COLOR[severity]
    : node.status === "offline"
      ? OFFLINE_COLOR
      : SEVERITY_COLOR.LOW;
  return { severity, color };
}

export default function HazardMap({
  nodes,
  alerts = [],
  readings = [],
  predictions = [],
  live = false,
  simulation = false,
  ml = null,
  mlNodeId = null,
  focus = null,
  onNodeClick,
}: HazardMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const nodeMarkersRef = useRef<Map<string, Marker>>(new Map());
  const alertMarkersRef = useRef<Map<string, Marker>>(new Map());
  const radiusDataRef = useRef<any>(EMPTY_FC);
  const modeRef = useRef<MapMode>("local");
  const layersRef = useRef<LayersState>({
  nodes: true,
  alerts: true,
  radius: true,
  rivers: true,
  boundary: true,
});
  const nodesRef = useRef<any[]>(nodes);

  const [mode, setMode] = useState<MapMode>("local");
  const [layers, setLayers] = useState<LayersState>({
  nodes: true,
  alerts: true,
  radius: true,
  rivers: true,
  boundary: true,
});
  const [layersOpen, setLayersOpen] = useState(false);
  const [tileError, setTileError] = useState(false);

  modeRef.current = mode;
  layersRef.current = layers;
  nodesRef.current = nodes;

  const readingsByNode = new Map(readings.map((r) => [r.node_id, r]));
  const predictionByNode = new Map(predictions.map((p) => [p.node_id, p]));
  const nodeByNode = new Map(nodes.map((n) => [n.node_id, n]));

  // Live trained-model response for the scored node — this is what makes the
  // map react to demo scenarios (marker, label, radius and popup all follow).
  const mlOnline = ml?.state === "online";
  const mlPrediction = mlOnline ? ml.prediction : null;
  const mlSevByNode = new Map<string, Severity>();
  if (mlPrediction && mlNodeId) {
    const band = bandToSeverity(mlPrediction.risk_level);
    if (band) mlSevByNode.set(mlNodeId, band);
  }

  const criticalAlert = alerts.find((a) => a.severity === "CRITICAL");

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new MapLibreMap({
      container: containerRef.current,
      style: buildMapStyle("local"),
      center: [86.05, 22.9],
      zoom: 7.4,
      attributionControl: { compact: true },
      canvasContextAttributes: { preserveDrawingBuffer: true },
      maxPitch: 70,
    });
    mapRef.current = map;

    map.addControl(new NavigationControl({ showCompass: false }), "top-right");
    map.addControl(new FullscreenControl(), "top-right");
    map.on("error" as any, (e: { source?: unknown } & ErrorEvent) => {
      // External tile hiccups shouldn't surface in the console/overlay, but we
      // DO flag them so the operator knows the live-imagery basemap is down.
      if (modeRef.current !== "local") {
        if (typeof e?.source === "string") setTileError(true);
      }
    });

    // Re-apply overlays after every style (mode) swap.
    map.on("style.load", () => {
      // Graticule — naval-chart grid.
      if (!map.getSource("sg-graticule")) {
        const features: any[] = [];
        for (let lng = -180; lng <= 180; lng += 5) {
          features.push({
            type: "Feature",
            properties: { major: lng % 15 === 0 },
            geometry: { type: "LineString", coordinates: [[lng, -85], [lng, 85]] },
          });
        }
        for (let lat = -80; lat <= 80; lat += 5) {
          features.push({
            type: "Feature",
            properties: { major: lat % 15 === 0 },
            geometry: { type: "LineString", coordinates: [[-180, lat], [180, lat]] },
          });
        }
        map.addSource("sg-graticule", {
          type: "geojson",
          data: { type: "FeatureCollection", features },
        });
      }
      if (!map.getLayer("sg-graticule")) {
        map.addLayer({
          id: "sg-graticule",
          type: "line",
          source: "sg-graticule",
          paint: {
            "line-color": "#ffffff",
            "line-opacity": 0.06,
            "line-width": ["interpolate", ["linear"], ["get", "major"], 0, 0.5, 1, 0.9],
          },
        });
      }

      // Risk-radius overlay
      if (!map.getSource("sg-radius")) {
        map.addSource("sg-radius", { type: "geojson", data: radiusDataRef.current });
      }
      if (!map.getLayer("sg-radius-fill")) {
        map.addLayer({
          id: "sg-radius-fill",
          type: "fill",
          source: "sg-radius",
          paint: {
            "fill-color": ["get", "color"],
            "fill-opacity": 0.16,
          },
        });
      }
      if (!map.getLayer("sg-radius-line")) {
        map.addLayer({
          id: "sg-radius-line",
          type: "line",
          source: "sg-radius",
          paint: {
            "line-color": ["get", "color"],
            "line-opacity": 0.55,
            "line-width": 1.4,
          },
        });
      }

      // Pilot geography overlays (approximate demo cartography)
      if (!map.getSource("sg-boundary")) {
        map.addSource("sg-boundary", {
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
        });
      }
      if (!map.getLayer("sg-boundary-line")) {
        map.addLayer({
          id: "sg-boundary-line",
          type: "line",
          source: "sg-boundary",
          paint: {
            "line-color": "#f5a524",
            "line-opacity": 0.5,
            "line-width": 1.2,
            "line-dasharray": [3, 2],
          },
        });
      }
      if (!map.getSource("sg-rivers")) {
        map.addSource("sg-rivers", {
          type: "geojson",
          data: {
            type: "FeatureCollection",
            features: RIVERS.map(function (r) {
              return {
                type: "Feature",
                properties: { name: r.name },
                geometry: { type: "LineString", coordinates: r.line },
              };
            }),
          },
        });
      }
      if (!map.getLayer("sg-rivers-line")) {
        map.addLayer({
          id: "sg-rivers-line",
          type: "line",
          source: "sg-rivers",
          paint: {
            "line-color": "#3b82c4",
            "line-opacity": 0.75,
            "line-width": ["interpolate", ["linear"], ["zoom"], 8, 1.2, 12, 2.6],
          },
        });
      }
      applyPilotLayerVisibility();
      applyRadiusVisibility();

      // Terrain — real elevation only in terrain mode.
      if (modeRef.current === "terrain") {
        if (!map.getSource("sg-terrain-dem")) {
          map.addSource("sg-terrain-dem", {
            type: "raster-dem",
            tiles: TERRAIN_DEM_TILES,
            tileSize: 256,
            maxzoom: 14,
            encoding: "terrarium",
          });
        }
        map.setTerrain({ source: "sg-terrain-dem", exaggeration: 1.25 });
      } else {
        map.setTerrain(null);
      }
    });

    return () => {
      map.remove();
      mapRef.current = null;
      nodeMarkersRef.current.clear();
      alertMarkersRef.current.clear();
    };
  }, []);

  function applyPilotLayerVisibility() {
    const map = mapRef.current;
    if (!map) return;
    const set = (layer: string, visible: boolean) => {
      try {
        if (map.getLayer(layer)) {
          map.setLayoutProperty(layer, "visibility", visible ? "visible" : "none");
        }
      } catch {
        // Layer may not exist yet mid-style-swap.
      }
    };
    set("sg-rivers-line", layersRef.current.rivers);
    set("sg-boundary-line", layersRef.current.boundary);
  }

  function applyRadiusVisibility() {
    const map = mapRef.current;
    if (!map) return;
    const visibility = layersRef.current.radius ? "visible" : "none";
    try {
      if (map.getLayer("sg-radius-fill")) {
        map.setLayoutProperty("sg-radius-fill", "visibility", visibility);
      }
      if (map.getLayer("sg-radius-line")) {
        map.setLayoutProperty("sg-radius-line", "visibility", visibility);
      }
    } catch {
      // Layer may not exist yet mid-style-swap.
    }
  }

  // Drilldown focus - ease to the selected region/node.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focus) return;
    map.easeTo({ center: [focus.lng, focus.lat], zoom: focus.zoom, duration: 900 });
  }, [focus]);

  // Mode switching — swap the style; markers are DOM and survive it.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    setTileError(false);
    map.setStyle(buildMapStyle(mode));
  }, [mode]);

  // Risk-radius geometry from real predictions (HIGH/CRITICAL only).
  useEffect(() => {
    const features = nodes
      .map((node) => {
        const { severity } = severityOf(
          node,
          predictionByNode.get(node.node_id),
          mlSevByNode.get(node.node_id)
        );
        const radiusKm = severity ? RADIUS_KM[severity] : undefined;
        if (!severity || !radiusKm) return null;
        const circle = circlePolygon(node.longitude, node.latitude, radiusKm);
        return { ...circle, properties: { color: SEVERITY_COLOR[severity] } };
      })
      .filter(Boolean);

    const fc = { type: "FeatureCollection", features };
    radiusDataRef.current = fc;
    const map = mapRef.current;
    if (map && map.getSource("sg-radius")) {
      (map.getSource("sg-radius") as GeoJSONSource).setData(fc as any);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes, predictions, ml, mlNodeId]);

  useEffect(() => {
    applyRadiusVisibility();
    applyPilotLayerVisibility();
  }, [layers.radius, layers.rivers, layers.boundary]);

  // Node markers — custom SentinelGrid diamonds with telemetry popups.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || nodes.length === 0) return;

    map.resize();

    // Redraw highest severities last so they sit on top when overlapped.
    const ordered = [...nodes].sort(
      (a, b) =>
        (SEVERITY_RANK[
          (severityOf(a, predictionByNode.get(a.node_id), mlSevByNode.get(a.node_id)).severity ?? "") as string
        ] ?? -1) - (SEVERITY_RANK[
          (severityOf(b, predictionByNode.get(b.node_id), mlSevByNode.get(b.node_id)).severity ?? "") as string
        ] ?? -1)
    );

    ordered.forEach((node) => {
      const { severity, color } = severityOf(
        node,
        predictionByNode.get(node.node_id),
        mlSevByNode.get(node.node_id)
      );
      const reading = readingsByNode.get(node.node_id);
      const prediction = predictionByNode.get(node.node_id);
      const isPrimary = mlOnline && node.node_id === mlNodeId;

      const el = document.createElement("div");
      el.className = `sg-marker${isPrimary ? " sg-marker-primary" : ""}`;
      el.style.setProperty("--sg-color", color);
      el.style.setProperty("--sg-glow", color);
      const pulse = severity === "CRITICAL";
      const sevTag =
        severity && severity !== "LOW"
          ? `<span class="sg-marker-sev" style="color:${color}">● ${SEVERITY_LABEL[severity].toUpperCase()}</span>`
          : "";
      el.innerHTML = `
        ${pulse ? `<span class="sg-marker-ping"></span>` : ""}
        <span class="sg-marker-ring"><span class="sg-marker-center">${TYPE_GLYPH[node.node_type] ?? "&bull;"}</span></span>
        <span class="sg-marker-label">${node.node_id}${sevTag}${
          isPrimary ? '<span class="sg-marker-primary-tag">ML</span>' : ""
        }</span>`;

      const fields = (TYPE_FIELDS[node.node_type] ?? []).map(({ field, label, unit }) => {
        const raw = reading ? reading[field] : null;
        const hasValue = raw !== null && raw !== undefined;
        return `<div class="sg-popup-field">
          <span class="sg-popup-field-label">${label}</span>
          <span class="num">${
            hasValue ? `${raw} <span class="sg-popup-unit">${unit}</span>` : '<span class="text-faint">N/A</span>'
          }</span>
        </div>`;
      });

      const statusLive =
        node.status === "online"
          ? '<span class="sg-popup-live">● LIVE</span>'
          : `<span class="sg-popup-live offline">● ${String(node.status).toUpperCase()}</span>`;

      // The scored gauge surfaces the REAL model response in its popup.
      const shownScore =
        isPrimary && mlPrediction ? mlPrediction.risk_score : prediction?.risk_score;
      const shownSev = severity
        ? `${isPrimary && mlPrediction ? "ML · " : ""}${SEVERITY_LABEL[severity].toUpperCase()}`
        : "NO EVALUATION";
      const mlRows =
        isPrimary && mlPrediction
          ? `<div class="sg-popup-row"><span>Model</span><span class="num">${mlPrediction.model_name} ${mlPrediction.model_version}</span></div>
             <div class="sg-popup-row"><span>Horizon</span><span class="num">high stage · next ${mlPrediction.horizon_hours} h</span></div>`
          : "";

      const popup = new Popup({ offset: 18, maxWidth: "300px" }).setHTML(`
        <div class="sg-popup">
          <div class="sg-popup-head">
            <span class="sg-popup-id">${node.node_id}</span>
            ${statusLive}
          </div>
          <p class="sg-popup-name">${node.name}</p>
          <div class="sg-popup-engine">${
            engineFor(node.node_id) ? ENGINE_LABEL[engineFor(node.node_id)!] : ""
          }${node.node_id === mlNodeId ? " &middot; REAL ML" : ""}</div>
          <div class="sg-popup-risk">
            <div>
              <p class="sg-popup-field-label">Risk score</p>
              <p class="sg-popup-score num">${
                shownScore !== undefined && shownScore !== null
                  ? shownScore.toFixed(2)
                  : '<span class="text-faint">—</span>'
              }</p>
            </div>
            <span class="sg-popup-sev" style="color:${color}">${shownSev}</span>
          </div>
          ${mlRows}
          <div class="sg-popup-grid">${fields.join("")}</div>
          <div class="sg-popup-row">
            <span>Last sync</span>
            <span class="num">${
              reading ? new Date(reading.timestamp).toLocaleTimeString() : "awaiting"
            }</span>
          </div>
          <a href="/nodes/${node.node_id}" class="sg-popup-link">View node →</a>
        </div>`);

      const marker = new Marker({ element: el, anchor: "center" })
        .setLngLat([node.longitude, node.latitude])
        .setPopup(popup)
        .addTo(map);

      el.addEventListener("click", () => {
        if (map.getZoom() < 6.5) {
          map.easeTo({ center: [node.longitude, node.latitude], zoom: 8, duration: 700 });
        }
        onNodeClick?.(node.node_id);
      });

      nodeMarkersRef.current.set(node.node_id, marker);
    });

    // Apply current layer visibility to freshly built markers.
    nodeMarkersRef.current.forEach((m) => {
      m.getElement().style.display = layersRef.current.nodes ? "" : "none";
    });

    if (!map.getBounds().contains([nodes[0].longitude, nodes[0].latitude]) || map.getZoom() < 2) {
      const bounds = new LngLatBounds();
      nodes.forEach((n) => bounds.extend([n.longitude, n.latitude]));
      map.fitBounds(bounds, { padding: 110, maxZoom: 11, duration: 800 });
    }

    return () => {
      nodeMarkersRef.current.forEach((m) => m.remove());
      nodeMarkersRef.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes, readings, predictions, ml, mlNodeId]);

  // Alert markers — distinct "!" glyphs at the alerting node's location.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    alertMarkersRef.current.forEach((m) => m.remove());
    alertMarkersRef.current.clear();
    if (!layersRef.current.alerts) return;

    alerts.forEach((alert) => {
      const node = nodeByNode.get(alert.node_id);
      if (!node) return;
      const color = SEVERITY_COLOR[alert.severity as Severity] ?? OFFLINE_COLOR;

      const el = document.createElement("div");
      el.className = "sg-alert-marker";
      el.innerHTML = `<span class="sg-alert-badge" style="--sg-glow:${color}">!</span>`;
      el.title = `${alert.severity} alert · ${alert.node_id}`;

      const marker = new Marker({ element: el, anchor: "center" })
        .setLngLat([node.longitude, node.latitude])
        .addTo(map);
      alertMarkersRef.current.set(alert.id, marker);
    });

    alertMarkersRef.current.forEach((m) => {
      m.getElement().style.display = layersRef.current.alerts ? "" : "none";
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alerts, nodes, layers.alerts]);

  useEffect(() => {
    nodeMarkersRef.current.forEach((m) => {
      m.getElement().style.display = layers.nodes ? "" : "none";
    });
  }, [layers.nodes]);

  useEffect(() => {
    alertMarkersRef.current.forEach((m) => {
      m.getElement().style.display = layers.alerts ? "" : "none";
    });
  }, [layers.alerts]);

  function focusNode(nodeId: string) {
    const node = nodeByNode.get(nodeId);
    const marker = nodeMarkersRef.current.get(nodeId);
    if (!node || !mapRef.current) return;
    mapRef.current.easeTo({ center: [node.longitude, node.latitude], zoom: 9, duration: 900 });
    if (marker) marker.togglePopup();
  }

  function resetView() {
    const map = mapRef.current;
    if (!map || nodes.length === 0) return;
    const bounds = new LngLatBounds();
    nodes.forEach((n) => bounds.extend([n.longitude, n.latitude]));
    map.fitBounds(bounds, { padding: 110, maxZoom: 11, duration: 900 });
  }

  const statusChip = simulation
    ? { text: "SIMULATED", cls: "border-warn/40 text-warn" }
    : live
      ? { text: "LIVE", cls: "border-ok/40 text-ok" }
      : { text: "OFFLINE", cls: "border-border text-muted" };

  const baseChip =
    mode === "local"
      ? { text: "OFFLINE GRID", cls: "border-hairline-strong text-foreground" }
      : tileError
        ? { text: "TILES DOWN · GRID FALLBACK", cls: "border-warn/40 text-warn" }
        : mode === "dark"
          ? { text: "DARK BASEMAP", cls: "border-hairline-strong text-foreground" }
          : { text: "SATELLITE BASEMAP", cls: "border-primary/40 text-primary" };

  const MODES: { key: MapMode; label: string }[] = [
    { key: "local", label: "Grid" },
    { key: "satellite", label: "Satellite" },
    { key: "dark", label: "Dark" },
    { key: "terrain", label: "Terrain" },
  ];

  const LAYER_ROWS: { key: keyof LayersState; label: string }[] = [
    { key: "nodes", label: "Sensor nodes" },
    { key: "alerts", label: "Active alerts" },
    { key: "radius", label: "ML risk radius" },
    { key: "rivers", label: "Rivers (approx.)" },
    { key: "boundary", label: "State boundary (approx.)" },
  ];

  return (
    <section className="relative h-[420px] overflow-hidden rounded-2xl border border-border lg:h-[520px]">
      <div
        ref={containerRef}
        className={`aciv-canvas absolute inset-0 bg-[#0b1512] ${mode === "dark" ? "map-mode-dark" : ""}`}
        style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
      />

      {/* Subtle readability scrim at the top only */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/45 to-transparent" />

      {/* Floating header */}
      <div className="pointer-events-none absolute left-4 top-4 z-10 flex max-w-[calc(100%-2rem)] flex-wrap items-start gap-2">
        <div className="pointer-events-auto inline-block rounded-xl border border-border bg-background/75 px-4 py-3 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <p className="label-mono">Response map</p>
            <span className={`chip ${statusChip.cls}`}>● {statusChip.text}</span>
            <span className={`chip ${baseChip.cls}`}>{baseChip.text}</span>
            {mlOnline && (
              <span className="chip border-ok/40 text-ok" title="Trained model is scoring the primary gauge">
                ● ML scoring
              </span>
            )}
          </div>
          <p className="mt-0.5 text-sm font-medium">Live environmental intelligence</p>
          <p className="num mt-1 text-xs text-muted">
            {nodes.length} nodes · {alerts.length} alerts ·{" "}
            {alerts.filter((a) => a.severity === "CRITICAL").length} critical
          </p>
        </div>
        {criticalAlert && (
          <button
            onClick={() => focusNode(criticalAlert.node_id)}
            className="pointer-events-auto rounded-xl border border-crit/40 bg-crit/15 px-3 py-2 text-left backdrop-blur-md transition-colors duration-200 hover:bg-crit/25"
          >
            <p className="num text-xs font-medium uppercase tracking-wider text-crit">
              Critical alert
            </p>
            <p className="num text-xs text-muted">{criticalAlert.node_id}</p>
            <p className="mt-0.5 text-xs font-medium text-foreground">Focus →</p>
          </button>
        )}
      </div>

      {/* Map style switcher */}
      <div className="absolute right-4 top-24 z-10 flex flex-col gap-1 rounded-xl border border-border bg-background/75 p-1.5 backdrop-blur-md">
        {MODES.map((m) => (
          <button
            key={m.key}
            onClick={() => setMode(m.key)}
            className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors duration-200 ${
              mode === m.key ? "bg-primary/15 text-primary" : "text-muted hover:bg-white/5 hover:text-foreground"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Reset view */}
      <button
        onClick={resetView}
        title="Reset view"
        className="absolute bottom-24 right-4 z-10 flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background/75 text-muted backdrop-blur-md transition-colors duration-200 hover:text-foreground"
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <path d="M3 3v5h5" />
        </svg>
      </button>

      {/* Layers panel */}
      <div className="absolute bottom-6 right-4 z-10 flex flex-col items-end gap-2">
        {layersOpen && (
          <div className="w-52 rounded-xl border border-border bg-background/85 p-3 backdrop-blur-md">
            <p className="label-mono">Map layers</p>
            <div className="mt-2 space-y-1.5">
              {LAYER_ROWS.map((row) => (
                <label
                  key={row.key}
                  className="flex cursor-pointer items-center gap-2.5 rounded-md px-1.5 py-1 text-sm text-muted transition-colors duration-150 hover:bg-white/5 hover:text-foreground"
                >
                  <input
                    type="checkbox"
                    checked={layers[row.key]}
                    onChange={() => setLayers((prev) => ({ ...prev, [row.key]: !prev[row.key] }))}
                    className="h-3.5 w-3.5 accent-[#f5a524]"
                  />
                  <span className="uppercase tracking-wider text-xs font-medium">
                    {row.label}
                  </span>
                </label>
              ))}
            </div>
          </div>
        )}
        <button
          onClick={() => setLayersOpen((open) => !open)}
          className={`rounded-lg border px-3 py-1.5 text-xs font-medium uppercase tracking-wider backdrop-blur-md transition-colors duration-200 ${
            layersOpen
              ? "border-primary/40 bg-primary/10 text-primary"
              : "border-border bg-background/75 text-muted hover:text-foreground"
          }`}
        >
          Layers
        </button>
      </div>

      {/* Legend */}
      <div className="absolute bottom-6 left-4 z-10 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-border bg-background/75 px-3.5 py-2.5 backdrop-blur-md">
        <span className="inline-flex items-center gap-1.5 text-xs text-muted">
          <span className="sg-legend-diamond" aria-hidden="true" />
          Sensor node
        </span>
        <span className="inline-flex items-center gap-1.5 text-xs text-muted">
          <span className="sg-legend-alert" aria-hidden="true">!</span>
          Alert
        </span>
        <span className="inline-flex items-center gap-1.5 text-xs text-muted">
          <span className="dot dot-ok" aria-hidden="true" />
          Normal
        </span>
        <span className="inline-flex items-center gap-1.5 text-xs text-muted">
          <span className="dot dot-warn" aria-hidden="true" />
          Watch
        </span>
        <span className="inline-flex items-center gap-1.5 text-xs text-muted">
          <span className="dot dot-high" aria-hidden="true" />
          High
        </span>
        <span className="inline-flex items-center gap-1.5 text-xs text-muted">
          <span className="dot dot-crit" aria-hidden="true" />
          Critical
        </span>
      </div>
    </section>
  );
}
