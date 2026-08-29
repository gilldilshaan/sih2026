"use client";

import { SimulationBanner } from "@/components/shared/SimulationBanner";
import {
  SCENARIOS,
  SCENARIO_ORDER,
  type ScenarioKey,
} from "@/lib/demo/scenarios";

export type { ScenarioKey };

export interface SimulationControlProps {
  activeScenario: ScenarioKey | null;
  onScenarioSelect: (scenario: ScenarioKey) => void;
  onReset: () => void;
}

export function SimulationControls({
  activeScenario,
  onScenarioSelect,
  onReset,
}: SimulationControlProps) {
  return (
    <section className="panel p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <p className="label-mono">Simulation</p>
            <SimulationBanner isActive={activeScenario !== null} />
          </div>
          <p className="mt-0.5 text-sm font-medium">
            Inject a realistic CWC gauge event into the feed
          </p>
        </div>
        <button
          onClick={() => onReset()}
          disabled={activeScenario === null}
          title="Return to the live feed"
          className="rounded-lg border border-crit/30 px-3 py-1.5 text-xs font-medium text-crit transition-all duration-200 hover:bg-crit/10 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40"
        >
          Reset to live
        </button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {SCENARIO_ORDER.map((key) => {
          const active = activeScenario === key;
          return (
            <button
              key={key}
              onClick={() => onScenarioSelect(key)}
              className={`rounded-lg border px-3 py-1.5 text-sm transition-all duration-200 active:scale-[0.98] ${
                active
                  ? "border-primary/50 bg-primary/10 font-medium text-primary"
                  : "border-border text-muted hover:border-[#2c3648] hover:bg-raised hover:text-foreground"
              }`}
            >
              {SCENARIOS[key].label}
            </button>
          );
        })}
      </div>

      <p className="mt-3 text-xs text-faint">
        {activeScenario
          ? SCENARIOS[activeScenario].headline
          : "Select a scenario to replay a week of realistic gauge telemetry — every risk level is scored by the live ML model."}
      </p>
    </section>
  );
}
