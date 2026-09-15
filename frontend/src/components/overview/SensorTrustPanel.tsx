"use client";

import type { TrustResponse } from "@/lib/api/overview";

/** SENSOR TRUST — the real trust composer output for a pilot node. Labeled
    RULE-BASED, never presented as a model confidence score. */
export function SensorTrustPanel({ data, error }: { data: TrustResponse | null; error?: string | null }) {
  const comps = data?.components ?? {};

  return (
    <div className="panel p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="label-mono">SENSOR TRUST</span>
        <span className="label-mono text-faint">RULE-BASED</span>
      </div>

      {data ? (
        <>
          <div className="flex items-end justify-between gap-3 rounded-lg border border-border bg-elevated-surface/40 px-3 py-2.5">
            <div>
              <div className="label-mono">SCORE</div>
              <div className="num text-3xl font-bold leading-none text-foreground">
                {data.trust_score.toFixed(1)}
              </div>
            </div>
            <span className={`num text-sm font-semibold ${
              data.trust_level === "DEGRADED" || data.trust_level === "LOW"
                ? "text-warn"
                : data.trust_level === "CRITICAL"
                  ? "text-crit"
                  : "text-primary"
            }`}>
              {data.trust_level}
            </span>
          </div>

          <div className="mt-2.5 space-y-1.5">
            {Object.entries(comps).map(([key, v]) => (
              <div key={key} className="flex items-center justify-between gap-3">
                <span className="label-mono">{key.replace(/_/g, " ")}</span>
                <div className="flex items-center gap-2">
                  <div className="h-1.5 w-20 overflow-hidden rounded-full bg-raised">
                    <div
                      className="h-full rounded-full bg-primary/70"
                      style={{ width: `${Math.max(0, Math.min(100, v))}%` }}
                    />
                  </div>
                  <span className="num w-10 text-right text-xs text-muted">{v.toFixed(1)}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3 rounded-md border border-border bg-elevated-surface/40 px-2.5 py-1.5 text-[10px] text-faint">
            {data.labeling}
          </div>
        </>
      ) : error ? (
        <div className="rounded-lg border border-crit/25 bg-crit/[0.05] px-3 py-2.5 text-xs text-crit">
          Trust feed unavailable. {error}
        </div>
      ) : (
        <div className="rounded-lg border border-border bg-elevated-surface/40 p-4 text-center">
          <span className="label-mono text-faint">NO TRUST SCORE</span>
          <p className="mt-1 text-xs text-muted">Trust has not been evaluated yet.</p>
        </div>
      )}
    </div>
  );
}