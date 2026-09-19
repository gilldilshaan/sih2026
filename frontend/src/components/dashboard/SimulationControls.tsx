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

/** Scenario ↔ risk-band color ramp: the NORMAL→CRITICAL progression is
    visible in the buttons themselves. */
const SCENARIO_TONE: Record<ScenarioKey, string> = {
  normal: "#3ddc97",
  watch: "#fbbf24",
  high_risk: "#fb923c",
  critical: "#f87171",
};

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
            <SimulationBanner
              isActive={activeScenario !== null}
              label={activeScenario ? SCENARIOS[activeScenario].label : null}
            />
          </div>
          <p className="mt-0.5 text-sm font-medium">
            Replay a realistic CWC gauge event — scored live by the trained ML model
          </p>
        </div>
        <button
          onClick={() => onReset()}
          disabled={activeScenario === null}
          title="Return to the live feed"
          className="rounded-full border border-crit/30 px-3.5 py-1.5 text-xs font-medium uppercase tracking-[0.08em] text-crit transition-all duration-200 hover:bg-crit/10 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40"
        >
          Reset to live
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {SCENARIO_ORDER.map((key, i) => {
          const def = SCENARIOS[key];
          const active = activeScenario === key;
          const tone = SCENARIO_TONE[key];
          return (
            <button
              key={key}
              onClick={() => onScenarioSelect(key)}
              className={`flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm transition-all duration-300 active:scale-[0.98] ${
                active
                  ? "font-medium"
                  : "border-hairline text-muted hover:border-hairline-strong hover:bg-white/[0.04] hover:text-foreground"
              }`}
              style={active ? { borderColor: tone, color: tone, backgroundColor: `${tone}14` } : undefined}
            >
              <span className="num text-[10px] opacity-70">0{i + 1}</span>
              {def.label}
            </button>
          );
        })}
      </div>

      <p className="mt-3 text-xs text-faint">
        {activeScenario
          ? SCENARIOS[activeScenario].headline
          : "Select a scenario to inject one week of realistic gauge telemetry — every risk level on screen comes from the live model."}
      </p>
    </section>
  );
}
