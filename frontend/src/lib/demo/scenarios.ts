// Demo scenarios for the Environmental Intelligence Network dashboard.
//
// Each scenario is a synthetic-but-realistic week of hourly CWC gauge
// telemetry (a monsoon hydrograph: base flow → rising limb → peak). The
// series is sent to the REAL trained model through the inference API, so the
// risk level shown on the dashboard is always the model's own response —
// never a hardcoded label.
//
// Grounding (ml/artifacts/*, backend/app/station_registry.json):
//   station "Jamshedpur" — Subarnarekha river, Jamshedpur, Jharkhand
//   gauge datum 111.0 m; trained label threshold θ = 5.54 m above gauge zero
//   observed hourly stage range 0–17.6 m (2021–2025 CWC training data)
//
// The band each scenario provokes from the model is asserted by
// frontend/scripts/validate_scenarios.py against the live backend.

export type ScenarioKey = "normal" | "watch" | "high_risk" | "critical";

export const DEMO_STATION = {
  stationId: "Jamshedpur",
  river: "Subarnarekha",
  datumM: 111.0,
  thresholdM: 5.54,
  latitude: 22.815556,
  longitude: 86.216111,
} as const;

export interface ScenarioDefinition {
  key: ScenarioKey;
  label: string;
  headline: string;
  /** (hour_from_series_start, stage_m_above_datum) rising-limb anchors */
  stageAnchors: [number, number][];
  /** (hour_from_series_start, mm/h) rainfall-burst anchors */
  rainAnchors: [number, number][];
  /** Risk band the model returns for this scenario (validated end-to-end). */
  expectedLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
}

const HOURS = 168; // one full week of hourly telemetry — every feature real

export const SCENARIOS: Record<ScenarioKey, ScenarioDefinition> = {
  normal: {
    key: "normal",
    label: "Normal",
    headline: "Base flow on the Subarnarekha — light drizzle, stable gauge.",
    stageAnchors: [
      [0, 4.5],
      [60, 4.42],
      [120, 4.32],
      [167, 4.26],
    ],
    rainAnchors: [
      [0, 0],
      [40, 0],
      [41, 0.8],
      [42, 0],
      [110, 0],
      [111, 1.2],
      [112, 0],
      [167, 0],
    ],
    expectedLevel: "LOW",
  },
  watch: {
    key: "watch",
    label: "Watch",
    headline: "Rain burst building — gauge climbing slowly toward θ.",
    stageAnchors: [
      [0, 4.4],
      [96, 4.45],
      [140, 4.7],
      [167, 5.55],
    ],
    rainAnchors: [
      [0, 0],
      [130, 0],
      [140, 4],
      [150, 12],
      [158, 16],
      [163, 12],
      [167, 9],
    ],
    expectedLevel: "MEDIUM",
  },
  high_risk: {
    key: "high_risk",
    label: "High risk",
    headline: "Sustained heavy rain — river rising fast toward the threshold.",
    stageAnchors: [
      [0, 4.5],
      [120, 4.6],
      [144, 4.85],
      [160, 5.6],
      [167, 6.5],
    ],
    rainAnchors: [
      [0, 0],
      [126, 0],
      [138, 8],
      [150, 20],
      [158, 30],
      [163, 26],
      [167, 22],
    ],
    expectedLevel: "HIGH",
  },
  critical: {
    key: "critical",
    label: "Critical",
    headline: "Extreme event — river above the trained exceedance threshold.",
    stageAnchors: [
      [0, 4.55],
      [120, 4.65],
      [144, 5.0],
      [158, 5.95],
      [163, 6.65],
      [167, 7.15],
    ],
    rainAnchors: [
      [0, 0],
      [120, 0],
      [132, 10],
      [144, 24],
      [154, 32],
      [160, 26],
      [167, 22],
    ],
    expectedLevel: "CRITICAL",
  },
};

export const SCENARIO_ORDER: ScenarioKey[] = ["normal", "watch", "high_risk", "critical"];

function interp(anchors: [number, number][], t: number): number {
  if (t <= anchors[0][0]) return anchors[0][1];
  if (t >= anchors[anchors.length - 1][0]) return anchors[anchors.length - 1][1];
  for (let k = 0; k < anchors.length - 1; k++) {
    const [t0, v0] = anchors[k];
    const [t1, v1] = anchors[k + 1];
    if (t0 <= t && t <= t1) {
      return v0 + (v1 - v0) * ((t - t0) / (t1 - t0));
    }
  }
  return anchors[anchors.length - 1][1];
}

export interface ScenarioPoint {
  timestamp: string; // ISO UTC, hourly
  water_level: number; // gauge reading above MSL (datum + stage), m
  rainfall: number; // mm in the hour
  temperature: number; // °C
  humidity: number; // %
}

/**
 * Deterministic hourly series for a scenario, ending at the top of the
 * current hour. Mirrors scripts/validate_scenarios.py exactly.
 */
export function buildScenarioSeries(key: ScenarioKey, now: Date = new Date()): ScenarioPoint[] {
  const def = SCENARIOS[key];
  const end = new Date(now);
  end.setUTCMinutes(0, 0, 0);
  const points: ScenarioPoint[] = [];
  for (let i = 0; i < HOURS; i++) {
    const t = new Date(end.getTime() - (HOURS - 1 - i) * 3_600_000);
    const stage = interp(def.stageAnchors, i) + 0.02 * Math.sin((2 * Math.PI * i) / 13.0 + 1.0);
    const rain = Math.max(0, interp(def.rainAnchors, i));
    points.push({
      timestamp: t.toISOString(),
      water_level: Math.round((DEMO_STATION.datumM + stage) * 100) / 100,
      rainfall: Math.round(rain * 10) / 10,
      temperature: Math.round((27.5 - rain * 0.06 + 1.5 * Math.sin((2 * Math.PI * i) / 24)) * 10) / 10,
      humidity: Math.round(Math.min(99, 68 + rain * 0.8)),
    });
  }
  return points;
}
