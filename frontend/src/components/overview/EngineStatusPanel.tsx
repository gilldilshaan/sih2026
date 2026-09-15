"use client";

import type { InferenceHealth } from "@/lib/api/inference";

export interface EngineRow {
  hazard: string;
  engine: string;
  mode: "ml" | "rules";
  state: "active" | "idle" | "unavailable";
  note: string;
}

/** MULTI-HAZARD STATUS — the five hazard engines and how they evaluate data.
    Flood = trained ML (real). Everything else = rule engines, honestly marked. */
export function EngineStatusPanel({ health, error }: { health: InferenceHealth | null; error?: string | null }) {
  const rows: EngineRow[] = [
    {
      hazard: "FLOOD",
      engine: "GRADIENT BOOSTING · 150 TREES",
      mode: "ml",
      state: health?.inference_ready ? "active" : error ? "unavailable" : "idle",
      note: health?.model_version ?? (error ? "service unreachable" : "loading model status…"),
    },
    {
      hazard: "FIRE",
      engine: "EDGE RULE ENGINE",
      mode: "rules",
      state: "idle",
      note: "seasonal susceptibility only",
    },
    {
      hazard: "AIR QUALITY",
      engine: "THRESHOLD ANALYSIS",
      mode: "rules",
      state: "idle",
      note: "awaiting sensor frame",
    },
    {
      hazard: "INDUSTRIAL",
      engine: "ANOMALY DETECTION",
      mode: "rules",
      state: "idle",
      note: "awaiting sensor frame",
    },
    {
      hazard: "LANDSLIDE",
      engine: "GEO THRESHOLDS",
      mode: "rules",
      state: "idle",
      note: "awaiting sensor frame",
    },
  ];

  return (
    <div className="panel p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="label-mono">MULTI-HAZARD ENGINES</span>
        <span className="label-mono text-faint">TRAINED ML + RULE ENGINES</span>
      </div>
      <div className="space-y-2">
        {rows.map((r) => (
          <div
            key={r.hazard}
            className="group flex items-center justify-between gap-3 rounded-xl border border-hairline bg-white/[0.02] px-3.5 py-3 transition-all duration-200"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className={`dot ${r.state === "active" ? "dot-ok" : r.state === "unavailable" ? "dot-crit" : "dot-off"}`} />
              <div className="min-w-0">
                <div className="label-mono text-foreground">{r.hazard}</div>
                <div className="mt-0.5 truncate text-[11px] text-muted">{r.note}</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden truncate text-right text-[10px] text-faint sm:block max-w-[180px]">{r.engine}</span>
              <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                r.mode === "ml"
                  ? "border-primary/30 bg-primary/[0.07] text-primary"
                  : "border-hairline text-faint"
              }`}>
                {r.mode === "ml" ? "MODE: ML" : "RULE-BASED"}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}