"use client";

import type { BlindSpotsResponse } from "@/lib/api/overview";

/** COVERAGE GAPS — detected blind spots in the monitoring network, from the
    real /v1/intelligence/blind-spots computation. */
export function CoverageGaps({ data, error }: { data: BlindSpotsResponse | null; error?: string | null }) {
  const spots = data?.top_candidates ?? [];

  return (
    <div className="panel p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="label-mono">COVERAGE GAPS</span>
        <span className="label-mono text-faint">
          {data ? `${data.stats.blind_spot_cells} BLIND CELLS` : "—"}
        </span>
      </div>

      {spots.length > 0 ? (
        <div className="space-y-2">
          {spots.slice(0, 3).map((s, i) => (
            <div key={i} className="rounded-lg border border-border bg-elevated-surface/40 px-3 py-2.5">
              <div className="flex items-center justify-between gap-3">
                <span className="label-mono">{s.lat.toFixed(3)}, {s.lon.toFixed(3)}</span>
                <span className="num text-sm text-high">
                  coverage {(s.coverage * 100).toFixed(1)}%
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-2 text-[10px] text-muted">
                <span className="chip">RISK EXP {(s.risk_exposure ?? 0).toFixed(0)}</span>
                <span className="chip">NEAREST {(s.nearest_node_km ?? 0).toFixed(1)} km</span>
                <span className="chip">BLIND {s.blind_spot_score.toFixed(2)}</span>
              </div>
              <p className="mt-1.5 text-[11px] text-muted">{s.recommendation}</p>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="rounded-lg border border-crit/25 bg-crit/[0.05] px-3 py-2.5 text-xs text-crit">
          Blind-spot feed unavailable. {error}
        </div>
      ) : (
        <div className="rounded-lg border border-border bg-elevated-surface/40 p-4 text-center">
          <span className="label-mono text-faint">NO BLIND SPOTS</span>
          <p className="mt-1 text-xs text-muted">Network coverage computation not yet available.</p>
        </div>
      )}

      {data && (
        <div className="mt-3 rounded-md border border-border bg-elevated-surface/40 px-2.5 py-1.5 text-[10px] text-faint">
          {data.labeling}
        </div>
      )}
    </div>
  );
}