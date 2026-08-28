"use client";

import { useEffect, useRef } from "react";
import {
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  Popup,
  type StyleSpecification as maplibreglStyleSpecification,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Severity } from "@/types/api";

const SEVERITY_COLOR: Record<Severity, string> = {
  LOW: "#3ddc97",
  MEDIUM: "#fbbf24",
  HIGH: "#fb923c",
  CRITICAL: "#f87171",
};

const SEVERITY_RANK: Record<string, number> = {
  LOW: 0,
  MEDIUM: 1,
  HIGH: 2,
  CRITICAL: 3,
};

/* Raster basemap rendered by maplibre locally; the dark aged-chart
   (ACIV-style) look comes from the CSS invert filter in globals.css.
   No background layer here — the container provides it, so the invert
   filter only affects map pixels. */
const CHART_STYLE: maplibreglStyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      maxzoom: 19,
      attribution: "© OpenStreetMap contributors",
    },
  },
  layers: [
    {
      id: "chart-tiles",
      type: "raster",
      source: "osm",
      paint: { "raster-opacity": 1, "raster-fade-duration": 300 },
    },
  ],
};

export default function HazardMap({ nodes }: { nodes: any[] }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new MapLibreMap({
      container: containerRef.current,
      style: CHART_STYLE,
      center: [77.4, 22.8],
      zoom: 3.6,
      attributionControl: { compact: true },
      canvasContextAttributes: { preserveDrawingBuffer: true },
    });
    mapRef.current = map;
    map.addControl(new NavigationControl({ showCompass: false }), "top-right");
    map.on("error", () => {
      // Tile hiccups shouldn't surface in the console/overlay.
    });

    // Naval-chart graticule
    map.on("load", () => {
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
      map.addSource("graticule", { type: "geojson", data: { type: "FeatureCollection", features } });
      map.addLayer({
        id: "graticule",
        type: "line",
        source: "graticule",
        paint: {
          "line-color": "#1c2c24",
          "line-width": ["interpolate", ["linear"], ["get", "major"], 0, 0.5, 1, 0.9],
          "line-opacity": 0.55,
        },
      });
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || nodes.length === 0) return;

    // The container may have resized while the loading placeholder was up.
    map.resize();

    let cancelled = false;
    const markers: Marker[] = [];

    // Draw higher severities last so critical markers sit on top when
    // stations overlap at low zoom.
    const ordered = [...nodes].sort(
      (a, b) =>
        (SEVERITY_RANK[a.predictedSeverity as string] ?? -1) -
        (SEVERITY_RANK[b.predictedSeverity as string] ?? -1)
    );

    ordered.forEach((node) => {
      const severity = node.predictedSeverity as Severity | undefined;
      const color = severity
        ? SEVERITY_COLOR[severity]
        : node.status === "offline"
          ? "#f87171"
          : "#3ddc97";

      const el = document.createElement("div");
      el.className = "map-marker";
      el.innerHTML = `
        <span class="map-marker-ping" style="background:${color}"></span>
        <span class="map-marker-dot" style="background:${color}; box-shadow:0 0 10px ${color}"></span>`;

      const popup = new Popup({ offset: 16, closeButton: false }).setHTML(`
        <div class="map-popup">
          <p class="map-popup-id">${node.node_id}</p>
          <p class="map-popup-name">${node.name}</p>
          <p class="map-popup-row"><span>Status</span><span>${node.status}</span></p>
          <p class="map-popup-row"><span>Risk</span><span>${severity ?? "no evaluation"}</span></p>
          <a href="/nodes/${node.node_id}" class="map-popup-link">Open station →</a>
        </div>`);

      markers.push(
        new Marker({ element: el, anchor: "center" })
          .setLngLat([node.longitude, node.latitude])
          .setPopup(popup)
          .addTo(map)
      );
    });

    if (!cancelled) {
      if (nodes.length === 1) {
        map.easeTo({
          center: [nodes[0].longitude, nodes[0].latitude],
          zoom: 9,
        });
      } else {
        const bounds = new LngLatBounds();
        nodes.forEach((n) => bounds.extend([n.longitude, n.latitude]));
        map.fitBounds(bounds, { padding: 110, maxZoom: 11, duration: 800 });
      }
    }

    return () => {
      cancelled = true;
      markers.forEach((m) => m.remove());
    };
  }, [nodes]);

  return (
    <section className="relative h-[420px] overflow-hidden rounded-2xl border border-border lg:h-[500px]">
      <div
        ref={containerRef}
        className="aciv-canvas absolute inset-0 bg-[#0b1512]"
        /* Inline position beats MapLibre's static→relative override, which
           collapses the container to 0px when CSS applies late. */
        style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
      />

      {/* Aged-chart vignette */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_10%,transparent_60%,rgba(5,10,8,0.35))]" />

      {/* Floating title block */}
      <div className="pointer-events-none absolute left-4 top-4 z-10">
        <div className="inline-block rounded-xl border border-border bg-background/70 px-4 py-3 backdrop-blur-md">
          <p className="label-mono">Environmental risk map</p>
          <p className="mt-0.5 text-sm font-medium">
            Live sensor network and hazard status
          </p>
        </div>
      </div>

      {/* Floating legend */}
      <div className="absolute bottom-6 left-4 z-10 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-border bg-background/70 px-3.5 py-2.5 backdrop-blur-md">
        {[
          { dot: "dot-ok", label: "Normal" },
          { dot: "dot-warn", label: "Watch" },
          { dot: "dot-high", label: "Warning" },
          { dot: "dot-crit", label: "Critical" },
        ].map((item) => (
          <span key={item.label} className="inline-flex items-center gap-1.5 text-xs text-muted">
            <span className={`dot ${item.dot}`} aria-hidden="true" />
            {item.label}
          </span>
        ))}
        <span className="chip">{nodes.length} stations</span>
      </div>
    </section>
  );
}
