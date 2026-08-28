"use client";

import { useSearchParams } from "next/navigation";
import { SimulationBanner } from "@/components/shared/SimulationBanner";
import { ConnectionStatus } from "@/components/shared/ConnectionStatus";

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
}: {
  isConnected: boolean;
  lastSync: Date | null;
  isMockMode: boolean;
  onlineNodes: number;
  totalNodes: number;
  alertsCount: number;
  criticalCount: number;
}) {
  const searchParams = useSearchParams();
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
        <SimulationBanner isActive={simulationBanner} />
        <ConnectionStatus isConnected={isConnected} />
        <span className="chip">
          {lastSync ? `Synced ${lastSync.toLocaleTimeString()}` : "Awaiting sync"}
        </span>
        <span className="chip">{totalNodes} nodes</span>
      </div>
    </div>
  );
}
