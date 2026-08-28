"use client";

import { useState, useCallback } from "react";

export type ScenarioType =
  | "normal"
  | "flood_escalation"
  | "critical_flood"
  | "fire_smoke"
  | "pollution";

export interface SimulationControlProps {
  mockMode: boolean;
  onScenarioSelect: (scenario: ScenarioType) => void;
  onReset: () => void;
}

const ScenarioLabels: Record<ScenarioType, string> = {
  normal: "Normal",
  flood_escalation: "Flood escalation",
  critical_flood: "Critical flood",
  fire_smoke: "Fire / smoke",
  pollution: "Pollution",
};

const ScenarioDescriptions: Record<ScenarioType, string> = {
  normal: "Baseline — no risk conditions.",
  flood_escalation: "Gradual water level rise over 8 steps.",
  critical_flood: "Immediate critical flood conditions.",
  fire_smoke: "Smoke and temperature spike.",
  pollution: "Air quality degradation.",
};

export function SimulationControls({ mockMode, onScenarioSelect, onReset }: SimulationControlProps) {
  const [recentScenario, setRecentScenario] = useState<ScenarioType | null>(null);

  const handleSelect = useCallback(
    (scenario: ScenarioType) => {
      onScenarioSelect(scenario);
      setRecentScenario(scenario);
    },
    [onScenarioSelect]
  );

  return (
    <section className="panel p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="label-mono">Simulation</p>
          <p className="mt-0.5 text-sm font-medium">Inject a scenario into the live feed</p>
        </div>
        <button
          onClick={() => onReset()}
          disabled={!mockMode}
          title="Reset simulation (only available in mock mode)"
          className="rounded-lg border border-crit/30 px-3 py-1.5 text-xs font-medium text-crit transition-all duration-200 hover:bg-crit/10 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40"
        >
          Reset
        </button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {(Object.keys(ScenarioLabels) as ScenarioType[]).map((scenario) => (
          <button
            key={scenario}
            onClick={() => handleSelect(scenario)}
            className={`rounded-lg border px-3 py-1.5 text-sm transition-all duration-200 active:scale-[0.98] ${
              recentScenario === scenario
                ? "border-primary/50 bg-primary/10 font-medium text-primary"
                : "border-border text-muted hover:border-[#2c3648] hover:bg-raised hover:text-foreground"
            }`}
          >
            {ScenarioLabels[scenario]}
          </button>
        ))}
      </div>

      <p className="mt-3 text-xs text-faint">
        {recentScenario ? ScenarioDescriptions[recentScenario] : "Select a scenario to see what it simulates."}
      </p>
    </section>
  );
}
