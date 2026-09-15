"use client";

import { Stat, StatDivider, StatRow } from "@/components/shared/Stat";
import { ALL_NODES } from "@/lib/geo/network";
import type { IntelligenceSummary } from "@/lib/api/overview";

function fmtTime(ts: number) {
  return new Date(ts).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

function fmtDate(ts: number) {
  return new Date(ts).toLocaleDateString([], {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function ActiveHazardChip({ label, count }: { label: string; count: number | string }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-hairline bg-white/[0.03] px-3 py-1.5">
      <span className="sg-live-dot text-ok" />
      <span className="label-mono">{label}</span>
      <span className="num text-foreground font-semibold">{count}</span>
    </span>
  );
}

/** Operational metrics strip — counts sourced live from /health + /stations +
    /v1/intelligence/summary. No invented numbers. */
export function MetricsStrip({
  stations,
  modelStatus,
  stationsError,
  modelError,
  summary,
  fetchedAt,
}: {
  stations: number | null;
  modelStatus: { ready: boolean; version: string } | null;
  stationsError?: string | null;
  modelError?: string | null;
  summary: IntelligenceSummary | null;
  fetchedAt: number;
}) {
  const trainedKnown = modelStatus?.version ?? null;

  return (
    <div className="panel mb-5 px-5 py-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="label-mono text-faint">OPERATIONAL CONTEXT</span>
        {summary?.system_status === "OPERATIONAL" && (
          <ActiveHazardChip label="SYSTEM" count="OPERATIONAL" />
        )}
        {summary && summary.active_hazards.length > 0 && (
          <ActiveHazardChip label="ACTIVE HAZARDS" count={summary.active_hazards.length} />
        )}
        {summary && (
          <ActiveHazardChip label="TRUSTED ALERTS" count={summary.trusted_alerts} />
        )}
        {summary && (
          <ActiveHazardChip label="BLIND SPOTS" count={summary.intelligence_blind_spots} />
        )}
        {fetchedAt > 0 && (
          <span className="ml-auto hidden items-center gap-2 rounded-full border border-hairline bg-white/[0.03] px-3 py-1.5 lg:inline-flex">
            <span className="label-mono text-faint">LAST FETCH</span>
            <span className="num text-foreground text-xs">
              {fmtDate(fetchedAt)} · {fmtTime(fetchedAt)}
            </span>
          </span>
        )}
      </div>
      <StatRow>
        <Stat
          label="MONITORED STATIONS"
          value={stations ?? (stationsError ? "—" : "…")}
          tone={stationsError ? "crit" : undefined}
        />
        <StatDivider />
        <Stat
          label="FLOOD MODEL"
          value={
            modelStatus
              ? modelStatus.ready
                ? "READY"
                : "NOT READY"
              : modelError
                ? "UNAVAILABLE"
                : "…"
          }
          tone={modelError ? "crit" : modelStatus?.ready ? "ok" : "warn"}
        />
        <StatDivider />
        <Stat
          label="MODEL VERSION"
          value={trainedKnown ?? "—"}
        />
        <StatDivider />
        <Stat
          label="EDGE NODES REGISTERED"
          value={ALL_NODES.length}
        />
      </StatRow>
    </div>
  );
}