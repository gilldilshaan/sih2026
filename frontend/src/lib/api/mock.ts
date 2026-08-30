import type { Node, SensorReading, Prediction, Alert } from "@/types/api";
import { ALL_NODES } from "@/lib/geo/network";

/**
 * Demo telemetry for the Jharkhand pilot network.
 *
 * The node registry lives in `lib/geo/network.ts` (single source of truth for
 * the hierarchy). Everything here is DEMO data — `simulation: true`, "DEMO"
 * labels in the UI — except the flood path, which is scored by the real
 * trained model through the inference API when the backend is up.
 *
 * Units: flood `water_level` = stage in metres above gauge zero (Jamshedpur
 * CWC gauge, datum 111.0 m, trained threshold θ = 5.54 m) — the same scale as
 * the demo scenario engine, so base feed and scenarios agree.
 */

const T0 = Date.now();

function iso(minutesAgo: number): string {
  return new Date(T0 - minutesAgo * 60_000).toISOString();
}

// ── Nodes ───────────────────────────────────────────────────────────────────
const NODE_META: Record<string, { battery: number; signal: number }> = {
  "JH-FLD-001": { battery: 91.2, signal: -58.0 },
  "JH-FLD-002": { battery: 88.4, signal: -63.5 },
  "JH-IND-001": { battery: 79.6, signal: -67.2 },
  "JH-AIR-001": { battery: 84.1, signal: -71.8 },
  "JH-FIRE-001": { battery: 95.3, signal: -81.4 },
  "JH-LSL-001": { battery: 90.8, signal: -77.9 },
};

export const MOCK_NODES: Node[] = ALL_NODES.map((n, i) => ({
  id: String(i + 1),
  node_id: n.nodeId,
  name: n.name,
  node_type: n.kind,
  latitude: n.lat,
  longitude: n.lng,
  status: "online",
  battery_level: NODE_META[n.nodeId]?.battery ?? 85,
  signal_strength: NODE_META[n.nodeId]?.signal ?? -70,
  created_at: "2026-08-01T06:00:00Z",
  updated_at: iso(2),
}));

// ── Telemetry (deterministic, 12 × 15-min samples per node) ────────────────
function buildReadings(
  nodeId: string,
  gen: (step: number) => Partial<SensorReading>,
): SensorReading[] {
  return Array.from({ length: 12 }, (_, k) => ({
    id: `${nodeId}-r${k + 1}`,
    node_id: nodeId,
    timestamp: iso((11 - k) * 15),
    water_level: null,
    rainfall: null,
    temperature: null,
    humidity: null,
    smoke_level: null,
    air_quality: null,
    soil_moisture: null,
    source: "mock",
    simulation: true,
    ...gen(k),
  }));
}

const round1 = (v: number) => Math.round(v * 10) / 10;
const round0 = (v: number) => Math.round(v);

export const MOCK_READINGS: Record<string, SensorReading[]> = {
  // Subarnarekha gauge — calm base flow (stage, metres above datum)
  "JH-FLD-001": buildReadings("JH-FLD-001", (k) => ({
    water_level: round1(4.32 + 0.05 * Math.sin(k / 2.2)),
    rainfall: k === 9 ? 0.4 : 0.0,
    temperature: round1(27.4 + 0.15 * k),
    humidity: round0(76 - 0.8 * k),
  })),
  // Kharkai confluence — slightly lower stage
  "JH-FLD-002": buildReadings("JH-FLD-002", (k) => ({
    water_level: round1(3.94 + 0.04 * Math.sin(k / 2.4)),
    rainfall: k === 9 ? 0.3 : 0.0,
    temperature: round1(27.9 + 0.15 * k),
    humidity: round0(75 - 0.8 * k),
  })),
  // Adityapur industrial estate — gas/smoke index drifting above baseline
  "JH-IND-001": buildReadings("JH-IND-001", (k) => ({
    temperature: round1(34.2 + 0.2 * k),
    humidity: round0(52 - k),
    smoke_level: round0(180 + 9 * k),
  })),
  // Sakchi urban air — AQI climbing toward the unhealthy band
  "JH-AIR-001": buildReadings("JH-AIR-001", (k) => ({
    temperature: round1(29.6 + 0.25 * k),
    humidity: round0(64 - 1.1 * k),
    air_quality: round0(92 + 5.4 * k),
  })),
  // Dalma forest ridge — dry, warm, low humidity (fire weather watch)
  "JH-FIRE-001": buildReadings("JH-FIRE-001", (k) => ({
    temperature: round1(36.1 + 0.3 * k),
    humidity: round0(34 - 0.9 * k),
    smoke_level: round0(42 + 4 * k),
    rainfall: 0.0,
  })),
  // Dalma foothill slope — soil moisture high but stable, no trigger rain
  "JH-LSL-001": buildReadings("JH-LSL-001", (k) => ({
    soil_moisture: round1(41.2 + 0.3 * Math.sin(k / 3)),
    rainfall: 0.0,
    temperature: round1(28.8 + 0.2 * k),
    humidity: round0(70 - 0.7 * k),
  })),
};

// ── Predictions (rule/threshold engines — the flood ML path is separate/live) ─
export const MOCK_PREDICTIONS: Prediction[] = [
  {
    id: "1",
    node_id: "JH-FIRE-001",
    timestamp: iso(4),
    hazard: "fire",
    risk_score: 0.62,
    severity: "HIGH",
    reason:
      "EDGE RULE ENGINE — 9 consecutive dry hours (RH 27%, 36.9°C) at the Dalma ridge; smoke index rising slowly. No ignition detected.",
    recommended_action:
      "Raise forest-range fire weather watch; pre-position the Dalma response crew.",
    prediction_minutes: 60,
    model_provider: "edge-rule-engine",
    model_name: "fire-weather-rules",
    evaluation_version: "rules-v1",
    created_at: iso(4),
  },
  {
    id: "2",
    node_id: "JH-AIR-001",
    timestamp: iso(6),
    hazard: "air_quality",
    risk_score: 0.48,
    severity: "MEDIUM",
    reason:
      "THRESHOLD ANALYSIS — AQI 148 (unhealthy for sensitive groups) and rising under a light inversion; below the 200 alert line.",
    recommended_action:
      "Advisory for sensitive groups; continue hourly AQI sampling.",
    prediction_minutes: 30,
    model_provider: "threshold-engine",
    model_name: "aqi-thresholds",
    evaluation_version: "rules-v1",
    created_at: iso(6),
  },
  {
    id: "3",
    node_id: "JH-IND-001",
    timestamp: iso(8),
    hazard: "smoke",
    risk_score: 0.44,
    severity: "MEDIUM",
    reason:
      "ANOMALY DETECTION — gas/smoke index 288 ppm, ~60% above the 7-day baseline for this hour; no exceedance of the industrial limit.",
    recommended_action:
      "Notify the estate safety office to verify stack scrubbers.",
    prediction_minutes: 20,
    model_provider: "anomaly-detector",
    model_name: "baseline-anomaly",
    evaluation_version: "rules-v1",
    created_at: iso(8),
  },
];

// ── Alerts ──────────────────────────────────────────────────────────────────
export const MOCK_ALERTS: Alert[] = [
  {
    id: "1",
    node_id: "JH-FIRE-001",
    timestamp: iso(4),
    hazard: "fire",
    severity: "HIGH",
    message:
      "Fire weather watch — Dalma Forest Ridge (EDGE RULE ENGINE). RH 27%, 36.9°C, 9 dry hours; no ignition detected.",
    risk_score: 0.62,
    acknowledged: false,
    acknowledged_at: null,
    created_at: iso(4),
  },
  {
    id: "2",
    node_id: "JH-AIR-001",
    timestamp: iso(6),
    hazard: "air_quality",
    severity: "MEDIUM",
    message:
      "AQI 148 at Sakchi (THRESHOLD ANALYSIS) — unhealthy for sensitive groups, rising trend.",
    risk_score: 0.48,
    acknowledged: false,
    acknowledged_at: null,
    created_at: iso(6),
  },
  {
    id: "3",
    node_id: "JH-IND-001",
    timestamp: iso(8),
    hazard: "smoke",
    severity: "MEDIUM",
    message:
      "Gas/smoke index 288 ppm at Adityapur estate (ANOMALY DETECTION) — 60% above baseline; within industrial limits.",
    risk_score: 0.44,
    acknowledged: false,
    acknowledged_at: null,
    created_at: iso(8),
  },
];

// Mock nodes with predicted severity (for map markers)
export const MOCK_NODES_WITH_PREDICTION: Node[] = MOCK_NODES.map((node) => {
  const latestPred = MOCK_PREDICTIONS.filter((p) => p.node_id === node.node_id).at(0);
  let predictedSeverity: string | undefined;
  if (latestPred) {
    predictedSeverity = latestPred.severity;
  }
  return {
    ...node,
    predictedSeverity,
  } as Node;
});

const NODE_IDS = MOCK_NODES.map((n) => n.node_id);

/** Mock API - used when NEXT_PUBLIC_MOCK_MODE=true (or as live fallback) */
export const mockApi = {
  nodes: {
    list: async (): Promise<Node[]> => MOCK_NODES_WITH_PREDICTION,
    get: async (nodeId: string): Promise<Node | null> =>
      MOCK_NODES_WITH_PREDICTION.find((n) => n.node_id === nodeId) ?? null,
  },
  telemetry: {
    latest: async (): Promise<SensorReading[]> => {
      const readings: SensorReading[] = [];
      for (const nodeId of NODE_IDS) {
        const nodeReadings = MOCK_READINGS[nodeId];
        if (nodeReadings && nodeReadings.length > 0) {
          readings.push(nodeReadings[nodeReadings.length - 1]);
        }
      }
      return readings;
    },
    history: async (nodeId: string): Promise<SensorReading[]> => MOCK_READINGS[nodeId] ?? [],
  },
  predictions: {
    latest: async (): Promise<Prediction[]> => MOCK_PREDICTIONS,
    history: async (nodeId: string): Promise<Prediction[]> =>
      MOCK_PREDICTIONS.filter((p) => p.node_id === nodeId),
  },
  alerts: {
    list: async (): Promise<Alert[]> => MOCK_ALERTS,
    acknowledge: async (alertId: string): Promise<Alert | null> =>
      MOCK_ALERTS.find((a) => a.id === alertId) ?? null,
  },
  network: {
    status: async () => ({
      status: "ok",
      database: "mock",
      mock_mode: true,
      node_count: MOCK_NODES.length,
      online_nodes: MOCK_NODES.length,
      offline_nodes: 0,
      active_alerts: MOCK_ALERTS.length,
      critical_alerts: MOCK_ALERTS.filter((a) => a.severity === "CRITICAL").length,
      timestamp: new Date().toISOString(),
    }),
  },
};
