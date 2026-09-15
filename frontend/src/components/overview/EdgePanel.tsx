"use client";

import { ALL_NODES, ENGINE_LABEL, type NodeKind } from "@/lib/geo/network";

const GLYPH: Record<NodeKind, string> = {
  flood: "W",
  fire: "F",
  air_quality: "A",
  industrial: "I",
  landslide: "S",
};

const KIND_LABEL: Record<NodeKind, string> = {
  flood: "FLOOD",
  fire: "FIRE",
  air_quality: "AIR",
  industrial: "INDUSTRIAL",
  landslide: "LANDSLIDE",
};

/** EDGE INTELLIGENCE — the real 6-node pilot registry with their configured
    hazard engines. No live readings exist, so telemetry state is honest:
    AWAITING TELEMETRY. */
export function EdgePanel() {
  return (
    <div className="panel p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="label-mono">EDGE INTELLIGENCE</span>
        <span className="chip text-faint border-border">EDGE HARDWARE · AWAITING TELEMETRY</span>
      </div>

      <div className="space-y-2">
        {ALL_NODES.map((n) => (
          <div
            key={n.nodeId}
            className="flex items-center justify-between gap-3 rounded-lg border border-border bg-elevated-surface/40 px-3 py-2"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-6 w-6 flex-none items-center justify-center rounded border border-primary/30 bg-primary/[0.06] text-[11px] font-bold text-primary">
                {GLYPH[n.kind]}
              </span>
              <div className="min-w-0">
                <div className="num text-sm text-foreground">{n.nodeId}</div>
                <div className="truncate text-[11px] text-muted">{n.name}</div>
              </div>
            </div>
            <div className="text-right">
              <span className="chip text-faint border-border">{KIND_LABEL[n.kind]}</span>
              <div className="mt-0.5 text-[10px] text-faint">{ENGINE_LABEL[n.engine]}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center gap-2 rounded-md border border-border bg-elevated-surface/40 px-2.5 py-1.5">
        <span className="sg-live-dot text-warn" />
        <span className="text-[10px] text-muted">
          Nodes are registered and online. No sensor frames have been received —
          engine inference begins with the first telemetry frame.
        </span>
      </div>
    </div>
  );
}