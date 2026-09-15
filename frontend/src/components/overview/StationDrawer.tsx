"use client";

import { Cross2Icon } from "@radix-ui/react-icons";
import { ALL_NODES } from "@/lib/geo/network";

interface StationDrawerProps {
  station: {
    station_id: string;
    state: string | null;
    river: string | null;
    basin: string | null;
    latitude: number | null;
    longitude: number | null;
    gauge_datum_m: number | null;
    label_threshold_m: number | null;
    label_trained: boolean;
  };
  onClose: () => void;
}

function fieldRow(label: string, value: string | null) {
  return (
    <div className="flex items-center justify-between gap-4 py-1.5">
      <span className="label-mono">{label}</span>
      <span className="num text-foreground text-sm">{value ?? "—"}</span>
    </div>
  );
}

/** Compact station detail drawer — real CWC registry values only. */
export function StationDrawer({ station, onClose }: StationDrawerProps) {
  const edge =
  station.latitude != null && station.longitude != null
    ? ALL_NODES.find(
        (n) =>
          Math.abs(n.lat - station.latitude!) < 0.01 &&
          Math.abs(n.lng - station.longitude!) < 0.01,
      )
    : undefined;
  return (
    <div className="ov-drawer">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="label-mono">SELECTED STATION</div>
          <div className="ov-drawer-title num">{station.station_id}</div>
        </div>
        <button className="ov-drawer-close" onClick={onClose} aria-label="Close station details">
          <Cross2Icon className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <span
          className={`chip ${station.label_trained ? "text-ok border-ok/30" : "text-faint border-border"}`}
        >
          {station.label_trained ? "MODEL TRAINED" : "INDICATIVE GAUGE"}
        </span>
        {edge && <span className="chip text-primary border-primary/30">EDGE NODE CO-LOCATED</span>}
      </div>

      <div className="mt-4">
        {fieldRow("STATE", station.state)}
        {fieldRow("RIVER", station.river)}
        {fieldRow("BASIN", station.basin)}
        {fieldRow("GAUGE DATUM", station.gauge_datum_m ? `${station.gauge_datum_m.toFixed(2)} m` : null)}
        {fieldRow("LABEL THRESHOLD", station.label_threshold_m ? `${station.label_threshold_m.toFixed(2)} m` : null)}
        {fieldRow("LATITUDE", station.latitude?.toFixed(4) ?? null)}
        {fieldRow("LONGITUDE", station.longitude?.toFixed(4) ?? null)}
      </div>

      <div className="mt-4 rounded-lg border border-border bg-elevated-surface p-3">
        <div className="label-mono mb-1">FLOOD POSTURE</div>
        <p className="text-xs text-muted leading-relaxed">
          {station.label_trained
            ? `Stage exceedance model trained at this CWC gauge. Live stage telemetry is required to produce a current assessment.`
            : `No trained threshold at this gauge — stage readings are reported but not scored by the ML model.`}
        </p>
      </div>
    </div>
  );
}