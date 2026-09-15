"use client";

import type { InferenceHealth } from "@/lib/api/inference";
import type { InferencePrediction } from "@/lib/api/inference";
import { bandStyles } from "@/lib/ui/levels";

/** FLOOD ASSESSMENT — trained-flood-model panel. Shows the real model metadata
    plus an honest AWAITING state when no live stage telemetry is available. */
export function FloodAssessment({
  health,
  flood,
  stationCount,
}: {
  health: InferenceHealth | null;
  flood: InferencePrediction | null;
  stationCount: number;
}) {
  return (
    <div className="panel p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="label-mono">FLOOD ASSESSMENT</span>
        <span className="label-mono text-faint">TRAINED MODEL</span>
      </div>

      {health && (
        <div className="space-y-2">
          <div className="flex items-center justify-between rounded-lg border border-border bg-elevated-surface/40 px-3 py-2">
            <span className="label-mono">MODEL</span>
            <span className="num text-sm text-foreground">{health.model_name}</span>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-border bg-elevated-surface/40 px-3 py-2">
            <span className="label-mono">VERSION</span>
            <span className="num text-sm text-foreground">{health.model_version}</span>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-border bg-elevated-surface/40 px-3 py-2">
            <span className="label-mono">FEATURES</span>
            <span className="num text-sm text-foreground">{health.feature_count}</span>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-border bg-elevated-surface/40 px-3 py-2">
            <span className="label-mono">TRAINED STATIONS</span>
            <span className="num text-sm text-foreground">{stationCount} of {health.stations_registered}</span>
          </div>
        </div>
      )}

      {!health && (
        <div className="rounded-lg border border-crit/25 bg-crit/[0.05] px-3 py-2.5 text-xs text-crit">
          Flood model service unreachable.
        </div>
      )}

      <div className="mt-3">
        {flood ? (
          <div className={`rounded-lg border px-3 py-3 ${bandStyles(flood.risk_level)}`}>
            <div className="flex items-center justify-between">
              <span className="label-mono">LATEST MODEL RESPONSE</span>
              <span className="num font-semibold">
                {flood.risk_level}
              </span>
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="label-mono">P(stage ≥ threshold)</span>
              <span className="num text-2xl font-bold">
                {(flood.risk_score * 100).toFixed(1)}%
              </span>
            </div>
            <p className="mt-2 text-[11px] text-muted">
              {flood.station_id} · horizon {flood.horizon_hours}h · threshold{" "}
              {(flood.threshold_used ?? 0).toFixed(2)} m
            </p>
          </div>
        ) : (
          <div className="rounded-lg border border-border bg-elevated-surface/40 p-4 text-center">
            <span className="label-mono text-faint">AWAITING TELEMETRY</span>
            <p className="mt-1 text-xs text-muted">
              No live stage telemetry has been received. The trained model is
              ready and will score the next received sensor frame.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}