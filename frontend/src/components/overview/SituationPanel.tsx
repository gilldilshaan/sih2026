"use client";

import { bandStyles, type RiskBand } from "@/lib/ui/levels";
import type { FireSusceptibilityResponse } from "@/lib/api/overview";
import type { InferencePrediction } from "@/lib/api/inference";

export interface HazardSituation {
  id: string;
  label: string;
  engine: string;
  band: RiskBand | null;
  status: "active" | "awaiting" | "unavailable";
  detail: string;
}

const BAND_TEXT: Record<RiskBand, string> = {
  LOW: "LOW",
  MEDIUM: "MODERATE",
  HIGH: "HIGH",
  CRITICAL: "CRITICAL",
};

/** CURRENT SITUATION — one row per monitored hazard. Bands come from real
    model responses (flood: inference; fire: susceptibility), otherwise the
    row is an honest AWAITING state. */
export function CurrentSituation({
  fire,
  flood,
}: {
  fire: FireSusceptibilityResponse | null;
  flood: InferencePrediction | null;
}) {
  const fireHazard: HazardSituation | null = (() => {
    if (!fire) return null;
    const zones = Object.entries(fire.zones);
    if (!zones.length) return null;
    const worst = zones
      .map(([_, z]) => z.days[z.days.length - 1]?.band ?? "LOW")
      .sort((a, b) => rank(b) - rank(a))[0] as RiskBand;
    return {
      id: "fire",
      label: "FIRE",
      engine: fire.engine,
      band: worst,
      status: "active",
      detail: `${zones.length} zones · susceptibility (not live detection)`,
    };
  })();

  const rows: HazardSituation[] = [
    {
      id: "flood",
      label: "FLOOD",
      engine: "GRADIENT BOOSTING (trained ML)",
      band: flood ? bandOf(flood.risk_level) : null,
      status: flood ? "active" : "awaiting",
      detail: flood
        ? `P(stage≥threshold)=${(flood.risk_score * 100).toFixed(1)}% · ${flood.station_id}`
        : "awaiting live stage telemetry",
    },
    fireHazard ?? {
      id: "fire",
      label: "FIRE",
      engine: "FIRE SUSCEPTIBILITY",
      band: null,
      status: "unavailable",
      detail: "susceptibility feed unavailable",
    },
    {
      id: "aq",
      label: "AIR QUALITY",
      engine: "THRESHOLD ANALYSIS",
      band: null,
      status: "awaiting",
      detail: "awaiting sensor frame",
    },
    {
      id: "industrial",
      label: "INDUSTRIAL",
      engine: "ANOMALY DETECTION",
      band: null,
      status: "awaiting",
      detail: "awaiting sensor frame",
    },
    {
      id: "landslide",
      label: "LANDSLIDE",
      engine: "GEO THRESHOLDS",
      band: null,
      status: "awaiting",
      detail: "awaiting sensor frame",
    },
  ];

  function rank(b: string) {
    return b === "CRITICAL" ? 4 : b === "HIGH" ? 3 : b === "MEDIUM" ? 2 : 1;
  }

  return (
    <div className="panel p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="label-mono">CURRENT SITUATION</span>
        <span className="label-mono text-faint">5 HAZARDS MONITORED</span>
      </div>
      <div className="space-y-2">
        {rows.map((r) => (
          <div
            key={r.id}
            className={`group flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 transition-all duration-200 ${
              r.band ? bandStyles(r.band) : "border-hairline bg-white/[0.02]"
            } ${r.status === "awaiting" ? "opacity-75" : ""}`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className={`dot ${r.band ? dotTone(r.band) : "dot-off"}`} />
                <span className="label-mono text-foreground">{r.label}</span>
              </div>
              <div className="mt-1 truncate text-[11px] text-muted">{r.detail}</div>
            </div>
            <div className="shrink-0 text-right">
              <span className={`num text-sm font-semibold ${r.band ? bandStyles(r.band) : "text-faint"}`}>
                {r.band ? BAND_TEXT[r.band] : r.status === "awaiting" ? "AWAITING" : "N/A"}
              </span>
              <div className="mt-0.5 text-[10px] text-faint">{r.engine}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function dotTone(b: string) {
  return b === "CRITICAL" ? "dot-crit" : b === "HIGH" ? "dot-high" : b === "MEDIUM" ? "dot-warn" : "dot-ok";
}

function bandOf(level: string): RiskBand | null {
  const l = level.toUpperCase();
  return l === "LOW" || l === "MEDIUM" || l === "HIGH" || l === "CRITICAL" ? l : null;
}