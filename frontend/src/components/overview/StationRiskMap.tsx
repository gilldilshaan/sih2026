"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  GeolocateControl,
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  type GeoJSONSource as MapLibreGeoJSONSource,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { buildMapStyle, circlePolygon } from "@/components/dashboard/mapConfig";
import { ALL_NODES, ENGINE_LABEL, findNode, JHARKHAND_OUTLINE, RIVERS, type NodeKind } from "@/lib/geo/network";
import { BAND_HEX, type RiskBand } from "@/lib/ui/levels";
import type { FireSusceptibilityResponse, OverviewStation } from "@/lib/api/overview";

const GLYPH: Record<NodeKind, string> = {
  flood: "W",
  fire: "F",
  air_quality: "A",
  industrial: "I",
  landslide: "S",
};

const TRAINED_COLOR = "#3ddc97";
const UNTRAINED_COLOR = "#8f9aa4";
const EDGE_COLOR = "#4ade80";

function bandOf(zone: FireSusceptibilityResponse["zones"][string]): RiskBand {
  const last = zone.days?.[zone.days.length - 1];
  if (last?.band === "LOW" || last?.band === "MEDIUM" || last?.band === "HIGH" || last?.band === "CRITICAL") {
    return last.band;
  }
  return "LOW";
}

export interface OverviewSelection {
  kind: "station" | "edge";
  id: string;
}

interface StationRiskMapProps {
  stations: OverviewStation[];
  fire?: FireSusceptibilityResponse | null;
  selected: OverviewSelection | null;
  onSelect: (sel: OverviewSelection | null) => void;
}

export function StationRiskMap({ stations, fire, selected, onSelect }: StationRiskMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const [mapReady, setMapReady] = useState(false);

  const stationsWithCoords = useMemo(
    () =>
      stations.filter(
        (s): s is OverviewStation & { latitude: number; longitude: number } =>
          typeof s.latitude === "number" &&
          typeof s.longitude === "number" &&
          Number.isFinite(s.latitude) &&
          Number.isFinite(s.longitude),
      ),
    [stations],
  );

  const fireZones = useMemo(() => {
    if (!fire) return [];
    return Object.entries(fire.zones).map(([name, zone]) => ({
      name,
      lat: zone.lat,
      lng: zone.lng,
      band: bandOf(zone),
      day: zone.days?.[zone.days.length - 1]?.date ?? fire.as_of,
      p: zone.days?.[zone.days.length - 1]?.p_fire ?? null,
    }));
  }, [fire]);

  const selectedCoord = useMemo(() => {
    if (!selected) return null;
    if (selected.kind === "edge") {
      const n = findNode(selected.id);
      return n ? { lat: n.lat, lng: n.lng } : null;
    }
    const s = stationsWithCoords.find((x) => x.station_id === selected.id);
    return s ? { lat: s.latitude, lng: s.longitude } : null;
  }, [selected, stationsWithCoords]);

  // init map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = new MapLibreMap({
      container: containerRef.current,
      style: buildMapStyle("local"),
      center: [86.3, 22.9],
      zoom: 8.2,
      attributionControl: false,
    });
    mapRef.current = map;
    map.addControl(new NavigationControl({ visualizePitch: false }), "top-left");

    // Add local geometry basemap (graticule, Jharkhand boundary, rivers)
    // once the style is ready — zero external tile requests.
    map.on("load", () => {
      // Subtle 5° graticule
      map.addSource("ov-graticule", {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: [
            ...Array.from({ length: Math.floor(180 / 5) + 1 }, (_, i) => {
              const lng = -180 + i * 5;
              return { type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates: [[lng, -85], [lng, 85]] } };
            }),
            ...Array.from({ length: Math.floor(160 / 5) + 1 }, (_, i) => {
              const lat = -80 + i * 5;
              return { type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates: [[-180, lat], [180, lat]] } };
            }),
          ],
        },
      });
      map.addLayer({
        id: "ov-graticule",
        type: "line",
        source: "ov-graticule",
        paint: { "line-color": "#ffffff", "line-opacity": 0.06, "line-width": 0.5 },
      });

      // Jharkhand state outline (orange dashed border)
      map.addSource("ov-boundary", {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: [{
            type: "Feature",
            properties: {},
            geometry: { type: "Polygon", coordinates: [[...JHARKHAND_OUTLINE, JHARKHAND_OUTLINE[0]]] },
          }],
        },
      });
      map.addLayer({
        id: "ov-boundary-fill",
        type: "fill",
        source: "ov-boundary",
        paint: { "fill-color": "#0f3d2e", "fill-opacity": 0.3 },
      });
      map.addLayer({
        id: "ov-boundary-line",
        type: "line",
        source: "ov-boundary",
        paint: { "line-color": "#f5a524", "line-opacity": 0.55, "line-width": 1.2, "line-dasharray": [3, 2] },
      });

      // Rivers (Subarnarekha, Kharkai)
      map.addSource("ov-rivers", {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: RIVERS.map((r) => ({
            type: "Feature" as const,
            properties: { name: r.name },
            geometry: { type: "LineString" as const, coordinates: r.line },
          })),
        },
      });
      map.addLayer({
        id: "ov-rivers-line",
        type: "line",
        source: "ov-rivers",
        paint: { "line-color": "#3b82f6", "line-opacity": 0.65, "line-width": ["interpolate", ["linear"], ["zoom"], 8, 1.2, 12, 2.6] },
      });

      setMapReady(true);
    });

    // If the wrapper was sized at 0 during the initial skeleton render,
    // MapLibre keeps that tiny viewport — watch the container and fix it.
    const ro = new ResizeObserver(() => map.resize());
    ro.observe(containerRef.current);
    return () => {
      ro.disconnect();
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // (re)render layers + markers when data or selection changes
  useEffect(() => {
    if (!mapReady || !mapRef.current) return;
    const map = mapRef.current;
    map.resize();

    // Clear prior markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    // Fire susceptibility zone polygons as GeoJSON layers
    const zoneFeature = { type: "FeatureCollection", features: [] as object[] };
    for (const zone of fireZones) {
      zoneFeature.features.push({
        type: "Feature",
        properties: { band: zone.band, name: zone.name },
        geometry: circlePolygon(zone.lng, zone.lat, 26).geometry,
      });
    }
    if (zoneFeature.features.length) {
      if (map.getSource("ov-fire-zones")) {
        (map.getSource("ov-fire-zones") as MapLibreGeoJSONSource).setData(zoneFeature as never);
      } else {
        map.addSource("ov-fire-zones", { type: "geojson", data: zoneFeature as never });
        map.addLayer({
          id: "ov-fire-zone-fill",
          type: "fill",
          source: "ov-fire-zones",
          paint: {
            "fill-color": [
              "match",
              ["get", "band"],
              "LOW", "rgba(61,220,151,0.12)",
              "MEDIUM", "rgba(251,191,36,0.16)",
              "HIGH", "rgba(251,146,60,0.20)",
              "CRITICAL", "rgba(248,113,113,0.24)",
              "rgba(61,220,151,0.10)",
            ],
            "fill-opacity": 0.9,
          },
        });
        map.addLayer({
          id: "ov-fire-zone-border",
          type: "line",
          source: "ov-fire-zones",
          paint: {
            "line-color": [
              "match",
              ["get", "band"],
              "LOW", "rgba(61,220,151,0.5)",
              "MEDIUM", "rgba(251,191,36,0.6)",
              "HIGH", "rgba(251,146,60,0.7)",
              "CRITICAL", "rgba(248,113,113,0.8)",
              "rgba(61,220,151,0.4)",
            ],
            "line-width": 1.2,
            "line-dasharray": [2, 2],
          },
        });
      }
    }

    const makeTag = (opts: { color: string; glyph: string; ring?: boolean; dim?: boolean }) => {
      const el = document.createElement("div");
      el.className = "ov-map-tag";
      if (opts.dim) el.classList.add("ov-map-tag-dim");
      if (opts.ring) el.classList.add("ov-map-tag-ring");
      el.style.setProperty("--tag-c", opts.color);
      el.innerHTML = `<span class="ov-map-tag-glyph">${opts.glyph}</span>`;
      return el;
    };

    // Edge network nodes — diamond tags with engine chips
    ALL_NODES.forEach((node) => {
      const el = makeTag({ color: EDGE_COLOR, glyph: GLYPH[node.kind], dim: true });
      const marker = new Marker({ element: el, anchor: "center" })
        .setLngLat([node.lng, node.lat])
        .addTo(map);
      marker.getElement().addEventListener("click", () => onSelect({ kind: "edge", id: node.nodeId }));
      markersRef.current.push(marker);

      const chip = document.createElement("div");
      chip.className = "ov-map-engine-chip";
      chip.textContent = ENGINE_LABEL[node.engine];
      const chipM = new Marker({ element: chip, anchor: "bottom" })
        .setLngLat([node.lng + 0.05, node.lat - 0.02])
        .addTo(map);
      chipM.getElement().style.pointerEvents = "none";
      markersRef.current.push(chipM);
    });

    // CWC gauge stations — trained (W) green vs untrained (w) gray
    stationsWithCoords.forEach((s) => {
      const el = makeTag({
        color: s.label_trained ? TRAINED_COLOR : UNTRAINED_COLOR,
        glyph: s.label_trained ? "W" : "w",
        ring: true,
      });
      const marker = new Marker({ element: el, anchor: "center" })
        .setLngLat([s.longitude, s.latitude])
        .addTo(map);
      marker.getElement().addEventListener("click", () =>
        onSelect({ kind: "station", id: s.station_id }),
      );
      markersRef.current.push(marker);
    });

    // Fit bounds to keep everything visible
    const points: [number, number][] = [
      ...stationsWithCoords.map((s) => [s.longitude, s.latitude] as [number, number]),
      ...fireZones.map((z) => [z.lng, z.lat] as [number, number]),
      ...ALL_NODES.map((n) => [n.lng, n.lat] as [number, number]),
    ];
    if (points.length) {
      const bounds = new LngLatBounds();
      points.forEach((p) => bounds.extend(p as [number, number]));
      map.fitBounds(bounds, { padding: 60, maxZoom: 10 });
    }
  }, [mapReady, stationsWithCoords, fireZones, selected, onSelect]);

  // Selected highlight — separate ring pinned to the chosen feature
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !selectedCoord) return;
    const el = document.createElement("div");
    el.className = "ov-map-select-ring";
    el.style.left = "0";
    el.style.top = "0";
    const marker = new Marker({ element: el, anchor: "center" })
      .setLngLat([selectedCoord.lng, selectedCoord.lat])
      .addTo(map);
    return () => {
      marker.remove();
    };
  }, [selectedCoord, mapReady]);

  return (
    <div className="ov-map-wrap">
      <div ref={containerRef} className="ov-map" style={{ background: "#0b1512" }} />
      {!mapReady && <div className="ov-map-loading label-mono">LOADING MAP…</div>}
      <div className="ov-vignette" />

      <div className="ov-glass-pill" style={{ top: 14, left: 14 }}>
        <span className="dot dot-ok" />
        <span className="label-mono text-foreground" style={{ letterSpacing: "0.22em" }}>
          JAMSEDPUR GRID
        </span>
        <span className="h-3 w-px bg-border" />
        <span className="label-mono text-faint">LIVE</span>
      </div>

      {stationsWithCoords.length > 0 && (
        <div
          className="ov-glass-pill num"
          style={{ top: 14, right: 14, fontSize: 11 }}
        >
          <span className="text-faint">STATIONS</span>
          <span className="font-bold text-foreground">{stationsWithCoords.length}</span>
          <span className="h-3 w-px bg-border" />
          <span className="text-faint">NODES</span>
          <span className="font-bold text-foreground">{ALL_NODES.length}</span>
        </div>
      )}

      <div className="ov-map-legend">
        <div className="label-mono">LEGEND</div>
        <div className="ov-map-legend-row">
          <span className="ov-map-legend-glyph" style={{ background: TRAINED_COLOR }} />
          <span>Trained CWC gauge</span>
        </div>
        <div className="ov-map-legend-row">
          <span className="ov-map-legend-glyph" style={{ background: UNTRAINED_COLOR }} />
          <span>Untrained CWC gauge</span>
        </div>
        <div className="ov-map-legend-row">
          <span className="ov-map-legend-glyph ov-map-legend-edge" />
          <span>Edge node</span>
        </div>
        {fireZones.length > 0 && (
          <>
            <div className="label-mono mt-1">FIRE SUSCEPTIBILITY</div>
            {fireZones.map((z) => (
              <div key={z.name} className="ov-map-legend-row">
                <span
                  className="ov-map-legend-glyph"
                  style={{ background: BAND_HEX[z.band], opacity: 0.7 }}
                />
                <span>{z.name}</span>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}