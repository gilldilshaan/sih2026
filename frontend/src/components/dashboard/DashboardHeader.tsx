"use client";

import { useSearchParams } from "next/navigation";
import { SimulationBanner } from "@/components/shared/SimulationBanner";
import { ConnectionStatus } from "@/components/shared/ConnectionStatus";
import type { InferenceStatus } from "@/lib/api/inference";

function Metric({ label, value, tone }: { label: string; value: number; tone?: "crit" }) {
  const highlight = tone === "crit" && value > 0;
  return (
    <div className="flex items-baseline gap-2.5">
      <span
        className={`num text-xl font-semibold leading-none ${
          highlight ? "text-crit" : "text-foreground"
        }`}
      >
        {value}
      </span>
      <span className="label-mono">{label}</span>
    </div>
  );
}

export function DashboardHeader({
  isConnected,
  lastSync,
  isMockMode,
  onlineNodes,
  totalNodes,
  alertsCount,
  criticalCount,
  mlStatus,
  scenarioLabel,
}: {
  isConnected: boolean;
  lastSync: Date | null;
  isMockMode: boolean;
  onlineNodes: number;
  totalNodes: number;
  alertsCount: number;
  criticalCount: number;
  mlStatus?: InferenceStatus | null;
  scenarioLabel?: string | null;
}) {
  const searchParams = useSearchParams();
  const mlChip =
    mlStatus?.state === "online"
      ? { cls: "border-ok/40 text-ok", text: "● Model online" }
      : mlStatus?.state === "loading"
        ? { cls: "", text: "● Model check…" }
        : mlStatus?.state === "error"
          ? { cls: "border-crit/40 text-crit", text: "● Model offline" }
          : null;

  const simulationBanner =
    isMockMode || searchParams.get("mock") === "true" || !!searchParams.get("simulation");

  return (
    <div className="panel flex flex-wrap items-center gap-x-8 gap-y-3 px-4 py-3">
      <Metric label="Active nodes" value={onlineNodes} />
      <div className="hidden h-6 w-px bg-border sm:block" />
      <Metric label="Active alerts" value={alertsCount} />
      <div className="hidden h-6 w-px bg-border sm:block" />
      <Metric label="Critical risks" value={criticalCount} tone="crit" />
      <div className="ml-auto flex flex-wrap items-center gap-2.5">
        <SimulationBanner isActive={simulationBanner || !!scenarioLabel} label={scenarioLabel} />
        <ConnectionStatus isConnected={isConnected} />
        {mlChip && (
          <span className={`chip ${mlChip.cls}`} title="ML inference service status">
            {mlChip.text}
          </span>
        )}
        <span className="chip">
          {lastSync ? `Synced ${lastSync.toLocaleTimeString()}` : "Awaiting sync"}
        </span>
        <span className="chip">{totalNodes} nodes</span>
      </div>
    </div>
  );
}
