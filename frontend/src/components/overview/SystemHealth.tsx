"use client";

import type { InferenceHealth } from "@/lib/api/inference";

function row(label: string, value: string, tone: "ok" | "warn" | "crit" | "muted") {
  return (
    <div className="flex items-center gap-1.5">
      <span className={`dot ${tone === "ok" ? "dot-ok" : tone === "warn" ? "dot-warn" : tone === "crit" ? "dot-crit" : "dot-off"}`} />
      <span className="label-mono">{label}</span>
      <span className={`num text-xs ${tone === "muted" ? "text-muted" : tone === "crit" ? "text-crit" : "text-foreground"}`}>{value}</span>
    </div>
  );
}

/** SYSTEM HEALTH — single status row derived from the live /health endpoint. */
export function SystemHealth({ health, error }: { health: InferenceHealth | null; error?: string | null }) {
  return (
    <div className="panel mb-4 flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2.5">
      <span className="label-mono text-faint">SYSTEM HEALTH</span>
      {error ? (
        row("API", "UNREACHABLE", "crit")
      ) : health ? (
        <>
          {row("API", "OK", "ok")}
          {row("MODEL", health.inference_ready ? "READY" : "LOADING", health.inference_ready ? "ok" : "warn")}
          {row("STATIONS", `${health.stations_registered} REGISTERED`, "ok")}
          {row("FEATURES", `${health.feature_count}`, "muted")}
          {row("ARTIFACTS", health.model_loaded ? "LOADED" : "MISSING", health.model_loaded ? "ok" : "crit")}
        </>
      ) : (
        row("CHECKING…", "", "muted")
      )}
    </div>
  );
}