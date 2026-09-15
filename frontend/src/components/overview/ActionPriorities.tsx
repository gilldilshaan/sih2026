"use client";

import type { PrioritiesResponse } from "@/lib/api/overview";
import { bandStyles } from "@/lib/ui/levels";

/** ACTION PRIORITIES — top-ranked actions from the real intelligence
    prioritizer. Exposure inputs are explicitly labeled OPERATOR-CONFIGURED
    (demo) — never presented as measured data. */
export function ActionPriorities({ data, error }: { data: PrioritiesResponse | null; error?: string | null }) {
  const rows = data?.priorities ?? [];

  return (
    <div className="panel p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="label-mono">ACTION PRIORITIES</span>
        <span className="label-mono text-faint">
          {data ? rows.length + " RANKED" : "—"}
        </span>
      </div>

      {rows.length > 0 ? (
        <div className="space-y-2">
          {rows.slice(0, 3).map((p) => (
            <div key={p.rank} className={`rounded-lg border px-3 py-2.5 ${bandStyles(p.band)}`}>
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="num text-lg font-bold text-faint">#{p.rank}</span>
                  <span className="label-mono">{p.zone}</span>
                </div>
                <span className={`num text-sm font-semibold ${bandStyles(p.band)}`}>
                  {p.action_priority.toFixed(1)}
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-2 text-[10px] text-muted">
                <span className="chip">HAZARD {p.hazard}</span>
                <span className="chip">SEV {p.severity}</span>
                <span className="chip">P(H) {(p.hazard_probability * 100).toFixed(1)}%</span>
                <span className="chip">TRUST {(p.data_trust * 100).toFixed(0)}%</span>
              </div>
              {p.why && p.why.length > 0 && (
                <p className="mt-1.5 truncate text-[11px] text-muted" title={p.why.join(" · ")}>
                  {p.why[0]}
                </p>
              )}
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="rounded-lg border border-crit/25 bg-crit/[0.05] px-3 py-2.5 text-xs text-crit">
          Action-priority feed unavailable. {error}
        </div>
      ) : (
        <div className="rounded-lg border border-border bg-elevated-surface/40 p-4 text-center">
          <span className="label-mono text-faint">NO PRIORITIZED ACTIONS</span>
          <p className="mt-1 text-xs text-muted">No actions surfaced by the intelligence layer.</p>
        </div>
      )}

      {data && data.priorities.length > 0 && (
        <div className="mt-3 rounded-md border border-border bg-elevated-surface/40 px-2.5 py-1.5 text-[10px] text-faint">
          {data.labeling || "Exposure inputs are operator-configured (demo)"}
        </div>
      )}
    </div>
  );
}