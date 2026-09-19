"use client";

import { findNode } from "@/lib/geo/network";

/**
 * Drilldown breadcrumb for the pilot:
 *   India → Jharkhand → East Singhbhum → Jamshedpur → JH-FLD-001
 * Selecting a level eases the map to that region (handled by the parent via
 * the `focus` prop on HazardMap).
 */

export interface BreadcrumbLevel {
  label: string;
  focus: { lng: number; lat: number; zoom: number };
}

export function buildPilotTrail(nodeId: string): BreadcrumbLevel[] {
  const node = findNode(nodeId);
  return [
    { label: "India", focus: { lng: 78.9, lat: 22.5, zoom: 4.1 } },
    { label: "Jharkhand", focus: { lng: 85.5, lat: 23.6, zoom: 7.0 } },
    { label: node?.district ?? "East Singhbhum", focus: { lng: 86.1, lat: 22.85, zoom: 9.6 } },
    { label: "Jamshedpur", focus: { lng: 86.2, lat: 22.82, zoom: 11.0 } },
    {
      label: nodeId,
      focus: node
        ? { lng: node.lng, lat: node.lat, zoom: 12.6 }
        : { lng: 86.216111, lat: 22.815556, zoom: 12.6 },
    },
  ];
}

export function Breadcrumb({
  trail,
  activeIndex,
  onSelect,
}: {
  trail: BreadcrumbLevel[];
  activeIndex: number;
  onSelect: (index: number) => void;
}) {
  return (
    <nav
      aria-label="Geographic drilldown"
      className="flex flex-wrap items-center gap-x-1.5 gap-y-1 font-mono text-[11px] uppercase tracking-[0.14em]"
    >
      {trail.map((level, i) => (
        <span key={level.label} className="flex items-center gap-1.5">
          {i > 0 && <span className="text-faint">›</span>}
          <button
            onClick={() => onSelect(i)}
            className={`rounded-full px-2 py-0.5 transition-all duration-200 ${
              i === activeIndex
                ? "bg-primary/10 font-semibold text-primary"
                : "text-muted hover:bg-white/5 hover:text-foreground"
            }`}
          >
            {level.label}
          </button>
        </span>
      ))}
    </nav>
  );
}
