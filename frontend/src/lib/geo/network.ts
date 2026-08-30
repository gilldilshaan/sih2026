// Geographic + organizational hierarchy for the Environmental Intelligence
// Network. Jharkhand is the live pilot (real trained ML at Jamshedpur); every
// other entry is an explicitly-labeled architecture/scaling placeholder.
//
// Authenticity rules (see CONTRACTS.md):
//   - flood nodes  → trained GradientBoosting via the inference API
//   - everything else → rule/threshold engines, labeled as such in the UI

export type DeploymentStatus =
  | "ACTIVE_PILOT"
  | "EXPANSION_READY"
  | "FUTURE_DEPLOYMENT";

export type HazardEngine =
  | "AI_MODEL_ACTIVE"
  | "EDGE_RULE_ENGINE"
  | "THRESHOLD_ANALYSIS"
  | "ANOMALY_DETECTION"
  | "GEO_THRESHOLDS";

export type NodeKind = "flood" | "fire" | "air_quality" | "industrial" | "landslide";

export interface NetworkNode {
  nodeId: string;
  name: string;
  kind: NodeKind;
  engine: HazardEngine;
  lat: number;
  lng: number;
  district: string;
  zone: string;
  rivers?: string;
  /** true → scored by the real trained model / real pipeline */
  real: boolean;
}

export interface NetworkZone {
  zone: string;
  district: string;
  nodes: NetworkNode[];
}

export interface NetworkDistrict {
  district: string;
  label: string;
  status: DeploymentStatus;
  zones: NetworkZone[];
}

export interface NetworkState {
  state: string;
  status: DeploymentStatus;
  /** map centroid for the national view */
  lat: number;
  lng: number;
  districts: NetworkDistrict[];
}

export const ENGINE_LABEL: Record<HazardEngine, string> = {
  AI_MODEL_ACTIVE: "AI MODEL ACTIVE",
  EDGE_RULE_ENGINE: "EDGE RULE ENGINE",
  THRESHOLD_ANALYSIS: "THRESHOLD ANALYSIS",
  ANOMALY_DETECTION: "ANOMALY DETECTION",
  GEO_THRESHOLDS: "GEO THRESHOLDS",
};

export const STATUS_LABEL: Record<DeploymentStatus, string> = {
  ACTIVE_PILOT: "ACTIVE PILOT",
  EXPANSION_READY: "EXPANSION READY",
  FUTURE_DEPLOYMENT: "FUTURE DEPLOYMENT",
};

const node = (
  nodeId: string,
  name: string,
  kind: NodeKind,
  engine: HazardEngine,
  lat: number,
  lng: number,
  district: string,
  zone: string,
  real = false,
  rivers?: string,
): NetworkNode => ({ nodeId, name, kind, engine, lat, lng, district, zone, real, rivers });

// ─── Jharkhand pilot — East Singhbhum / Jamshedpur ─────────────────────────
const eastSinghbhum: NetworkDistrict = {
  district: "East Singhbhum",
  label: "East Singhbhum",
  status: "ACTIVE_PILOT",
  zones: [
    {
      zone: "Subarnarekha Basin",
      district: "East Singhbhum",
      nodes: [
        node("JH-FLD-001", "Subarnarekha Gauge — Jamshedpur", "flood",
          "AI_MODEL_ACTIVE", 22.815556, 86.216111, "East Singhbhum",
          "Subarnarekha Basin", true, "Subarnarekha"),
        node("JH-FLD-002", "Kharkai Confluence Node", "flood",
          "AI_MODEL_ACTIVE", 22.8030, 86.2030, "East Singhbhum",
          "Subarnarekha Basin", false, "Kharkai"),
      ],
    },
    {
      zone: "Jamshedpur Industrial Belt",
      district: "East Singhbhum",
      nodes: [
        node("JH-IND-001", "Adityapur Industrial Estate", "industrial",
          "ANOMALY_DETECTION", 22.7907, 86.1736, "East Singhbhum",
          "Jamshedpur Industrial Belt"),
        node("JH-AIR-001", "Sakchi Urban Air Station", "air_quality",
          "THRESHOLD_ANALYSIS", 22.7996, 86.1979, "East Singhbhum",
          "Jamshedpur Industrial Belt"),
      ],
    },
    {
      zone: "Dalma Hills",
      district: "East Singhbhum",
      nodes: [
        node("JH-FIRE-001", "Dalma Forest Ridge", "fire",
          "EDGE_RULE_ENGINE", 22.8700, 86.1030, "East Singhbhum",
          "Dalma Hills"),
        node("JH-LSL-001", "Dalma Foothill Slope Array", "landslide",
          "GEO_THRESHOLDS", 22.8350, 86.0750, "East Singhbhum",
          "Dalma Hills"),
      ],
    },
  ],
};

const ranchi: NetworkDistrict = {
  district: "Ranchi",
  label: "Ranchi",
  status: "EXPANSION_READY",
  zones: [],
};
const dhanbad: NetworkDistrict = {
  district: "Dhanbad",
  label: "Dhanbad (mining belt)",
  status: "EXPANSION_READY",
  zones: [],
};
const bokaro: NetworkDistrict = {
  district: "Bokaro",
  label: "Bokaro",
  status: "FUTURE_DEPLOYMENT",
  zones: [],
};

export const JHARKHAND: NetworkState = {
  state: "Jharkhand",
  status: "ACTIVE_PILOT",
  lat: 23.6,
  lng: 85.5,
  districts: [eastSinghbhum, ranchi, dhanbad, bokaro],
};

// ─── National picture (conceptual — clearly labeled in the UI) ─────────────
export const FUTURE_STATES: { state: string; status: DeploymentStatus; lat: number; lng: number; note: string }[] = [
  { state: "Maharashtra", status: "EXPANSION_READY", lat: 19.75, lng: 75.71, note: "Mumbai–Pune industrial corridor" },
  { state: "Assam", status: "FUTURE_DEPLOYMENT", lat: 26.2, lng: 92.9, note: "Brahmaputra flood plain" },
  { state: "Kerala", status: "FUTURE_DEPLOYMENT", lat: 10.85, lng: 76.27, note: "Landslide + monsoon network" },
  { state: "Odisha", status: "FUTURE_DEPLOYMENT", lat: 20.95, lng: 85.09, note: "Subarnarekha delta extension" },
  { state: "West Bengal", status: "FUTURE_DEPLOYMENT", lat: 22.98, lng: 87.85, note: "Basin outlet monitoring" },
];

export const ALL_NODES: NetworkNode[] = JHARKHAND.districts.flatMap((d) =>
  d.zones.flatMap((z) => z.nodes),
);

export function findNode(nodeId: string): NetworkNode | undefined {
  return ALL_NODES.find((n) => n.nodeId === nodeId);
}

/** Breadcrumb trail for the pilot drilldown. */
export function pilotPath(nodeId?: string): string[] {
  const n = nodeId ? findNode(nodeId) : undefined;
  return n
    ? ["India", "Jharkhand", n.district, n.zone, n.nodeId]
    : ["India", "Jharkhand", "East Singhbhum", "Jamshedpur"];
}

/** Approximate Jharkhand state outline for the map overlay (illustrative,
    simplified — not a surveyed boundary). */
export const JHARKHAND_OUTLINE: [number, number][] = [
  [83.3, 23.55], [83.55, 24.1], [83.95, 24.45], [84.55, 24.85], [85.15, 25.2],
  [85.75, 25.32], [86.3, 25.18], [86.7, 25.05], [87.1, 25.2], [87.5, 24.95],
  [87.6, 24.6], [87.2, 24.3], [86.9, 24.1], [87.0, 23.7], [87.4, 23.4],
  [87.5, 23.0], [87.1, 22.7], [86.6, 22.3], [86.2, 21.98], [85.6, 22.1],
  [85.2, 22.4], [84.6, 22.5], [84.15, 22.75], [83.7, 22.9], [83.3, 23.2],
];

/** Approximate river courses through the pilot area (illustrative overlay). */
export const RIVERS: { name: string; line: [number, number][] }[] = [
  {
    name: "Subarnarekha",
    line: [
      [85.25, 23.35], [85.7, 23.1], [86.0, 23.0], [86.05, 22.97], [86.2, 22.81],
      [86.35, 22.7], [86.47, 22.58], [86.7, 22.35], [86.85, 22.15],
    ],
  },
  {
    name: "Kharkai",
    line: [[85.75, 22.3], [85.9, 22.5], [85.98, 22.69], [86.08, 22.75], [86.2, 22.8]],
  },
];
