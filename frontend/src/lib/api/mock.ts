import type { Node, SensorReading, Prediction, Alert } from "@/types/api";

// Core mock data - nodes and readings
export const MOCK_NODES: Node[] = [
  {
    id: "1",
    node_id: "FLOOD-01",
    name: "River Station Alpha",
    node_type: "flood",
    latitude: 28.6139,
    longitude: 77.2090,
    status: "online",
    battery_level: 87.3,
    signal_strength: -62.0,
    created_at: "2026-08-27T10:00:00Z",
    updated_at: "2026-08-27T12:29:55Z",
  },
  {
    id: "2",
    node_id: "FIRE-ENV-02",
    name: "Forest Perimeter South",
    node_type: "fire",
    latitude: 19.0760,
    longitude: 72.8777,
    status: "online",
    battery_level: 92.1,
    signal_strength: -58.5,
    created_at: "2026-08-27T10:05:00Z",
    updated_at: "2026-08-27T12:31:20Z",
  },
  {
    id: "3",
    node_id: "AIR-MONITOR-03",
    name: "Urban AQI Station",
    node_type: "air_quality",
    latitude: 19.2183,
    longitude: 72.8377,
    status: "online",
    battery_level: 76.5,
    signal_strength: -71.2,
    created_at: "2026-08-27T10:10:00Z",
    updated_at: "2026-08-27T12:18:45Z",
  },
];

const MOCK_READINGS: Record<string, SensorReading[]> = {
  "FLOOD-01": [
    
    { id: "1", node_id: "FLOOD-01", timestamp: "2026-08-27T11:00:00Z", water_level: 50.0, rainfall: 8.2, temperature: 27.1, humidity: 68.0, smoke_level: null, air_quality: null, soil_moisture: null, source: "mock", simulation: true },
    { id: "2", node_id: "FLOOD-01", timestamp: "2026-08-27T11:15:00Z", water_level: 52.3, rainfall: 10.1, temperature: 27.4, humidity: 67.5, smoke_level: null, air_quality: null, soil_moisture: null, source: "mock", simulation: true },
    { id: "3", node_id: "FLOOD-01", timestamp: "2026-08-27T11:30:00Z", water_level: 55.1, rainfall: 12.4, temperature: 27.8, humidity: 66.8, smoke_level: null, air_quality: null, soil_moisture: null, source: "mock", simulation: true },
    { id: "4", node_id: "FLOOD-01", timestamp: "2026-08-27T11:45:00Z", water_level: 58.4, rainfall: 15.2, temperature: 28.2, humidity: 65.9, smoke_level: null, air_quality: null, soil_moisture: null, source: "mock", simulation: true },
    { id: "5", node_id: "FLOOD-01", timestamp: "2026-08-27T12:00:00Z", water_level: 62.0, rainfall: 18.7, temperature: 28.6, humidity: 64.7, smoke_level: null, air_quality: null, soil_moisture: null, source: "mock", simulation: true },
    { id: "6", node_id: "FLOOD-01", timestamp: "2026-08-27T12:15:00Z", water_level: 66.5, rainfall: 22.3, temperature: 29.0, humidity: 63.1, smoke_level: null, air_quality: null, soil_moisture: null, source: "mock", simulation: true },
    { id: "7", node_id: "FLOOD-01", timestamp: "2026-08-27T12:30:00Z", water_level: 71.2, rainfall: 26.8, temperature: 29.4, humidity: 61.5, smoke_level: null, air_quality: null, soil_moisture: null, source: "mock", simulation: true },
    { id: "8", node_id: "FLOOD-01", timestamp: "2026-08-27T12:45:00Z", water_level: 75.8, rainfall: 31.5, temperature: 29.8, humidity: 59.8, smoke_level: null, air_quality: null, soil_moisture: null, source: "mock", simulation: true },
    { id: "9", node_id: "FLOOD-01", timestamp: "2026-08-27T13:00:00Z", water_level: 80.3, rainfall: 38.1, temperature: 30.2, humidity: 57.6, smoke_level: null, air_quality: null, soil_moisture: null, source: "mock", simulation: true },
    { id: "10", node_id: "FLOOD-01", timestamp: "2026-08-27T13:15:00Z", water_level: 84.7, rainfall: 44.2, temperature: 30.6, humidity: 55.2, smoke_level: null, air_quality: null, soil_moisture: null, source: "mock", simulation: true },
  ],
  "FIRE-ENV-02": [
    { id: "1", node_id: "FIRE-ENV-02", timestamp: "2026-08-27T11:00:00Z", water_level: null, rainfall: null, temperature: 32.0, humidity: 38.0, smoke_level: 120, air_quality: null, soil_moisture: null, source: "mock", simulation: true },
    { id: "2", node_id: "FIRE-ENV-02", timestamp: "2026-08-27T11:15:00Z", water_level: null, rainfall: null, temperature: 33.5, humidity: 35.2, smoke_level: 150, air_quality: null, soil_moisture: null, source: "mock", simulation: true },
    { id: "3", node_id: "FIRE-ENV-02", timestamp: "2026-08-27T11:30:00Z", water_level: null, rainfall: null, temperature: 35.2, humidity: 32.1, smoke_level: 200, air_quality: null, soil_moisture: null, source: "mock", simulation: true },
    { id: "4", node_id: "FIRE-ENV-02", timestamp: "2026-08-27T11:45:00Z", water_level: null, rainfall: null, temperature: 37.1, humidity: 29.4, smoke_level: 350, air_quality: null, soil_moisture: null, source: "mock", simulation: true },
    { id: "5", node_id: "FIRE-ENV-02", timestamp: "2026-08-27T12:00:00Z", water_level: null, rainfall: null, temperature: 39.0, humidity: 26.8, smoke_level: 550, air_quality: null, soil_moisture: null, source: "mock", simulation: true },
    { id: "6", node_id: "FIRE-ENV-02", timestamp: "2026-08-27T12:15:00Z", water_level: null, rainfall: null, temperature: 41.2, humidity: 24.1, smoke_level: 780, air_quality: null, soil_moisture: null, source: "mock", simulation: true },
    { id: "7", node_id: "FIRE-ENV-02", timestamp: "2026-08-27T12:30:00Z", water_level: null, rainfall: null, temperature: 43.5, humidity: 21.8, smoke_level: 950, air_quality: null, soil_moisture: null, source: "mock", simulation: true },
    { id: "8", node_id: "FIRE-ENV-02", timestamp: "2026-08-27T12:45:00Z", water_level: null, rainfall: null, temperature: 45.8, humidity: 19.2, smoke_level: 1200, air_quality: null, soil_moisture: null, source: "mock", simulation: true },
    { id: "9", node_id: "FIRE-ENV-02", timestamp: "2026-08-27T13:00:00Z", water_level: null, rainfall: null, temperature: 47.1, humidity: 17.5, smoke_level: 1500, air_quality: null, soil_moisture: null, source: "mock", simulation: true },
    { id: "10", node_id: "FIRE-ENV-02", timestamp: "2026-08-27T13:15:00Z", water_level: null, rainfall: null, temperature: 48.3, humidity: 15.9, smoke_level: 1800, air_quality: null, soil_moisture: null, source: "mock", simulation: true },
  ],
  "AIR-MONITOR-03": [
    { id: "1", node_id: "AIR-MONITOR-03", timestamp: "2026-08-27T11:00:00Z", water_level: null, rainfall: null, temperature: 28.5, humidity: 72.0, smoke_level: null, air_quality: 55, soil_moisture: null, source: "mock", simulation: true },
    { id: "2", node_id: "AIR-MONITOR-03", timestamp: "2026-08-27T11:15:00Z", water_level: null, rainfall: null, temperature: 28.8, humidity: 71.3, smoke_level: null, air_quality: 62, soil_moisture: null, source: "mock", simulation: true },
    { id: "3", node_id: "AIR-MONITOR-03", timestamp: "2026-08-27T11:30:00Z", water_level: null, rainfall: null, temperature: 29.1, humidity: 70.5, smoke_level: null, air_quality: 71, soil_moisture: null, source: "mock", simulation: true },
    { id: "4", node_id: "AIR-MONITOR-03", timestamp: "2026-08-27T11:45:00Z", water_level: null, rainfall: null, temperature: 29.5, humidity: 69.8, smoke_level: null, air_quality: 84, soil_moisture: null, source: "mock", simulation: true },
    { id: "5", node_id: "AIR-MONITOR-03", timestamp: "2026-08-27T12:00:00Z", water_level: null, rainfall: null, temperature: 30.1, humidity: 68.2, smoke_level: null, air_quality: 102, soil_moisture: null, source: "mock", simulation: true },
    { id: "6", node_id: "AIR-MONITOR-03", timestamp: "2026-08-27T12:15:00Z", water_level: null, rainfall: null, temperature: 30.8, humidity: 67.0, smoke_level: null, air_quality: 124, soil_moisture: null, source: "mock", simulation: true },
    { id: "7", node_id: "AIR-MONITOR-03", timestamp: "2026-08-27T12:30:00Z", water_level: null, rainfall: null, temperature: 31.2, humidity: 65.5, smoke_level: null, air_quality: 151, soil_moisture: null, source: "mock", simulation: true },
    { id: "8", node_id: "AIR-MONITOR-03", timestamp: "2026-08-27T12:45:00Z", water_level: null, rainfall: null, temperature: 31.9, humidity: 63.7, smoke_level: null, air_quality: 188, soil_moisture: null, source: "mock", simulation: true },
    { id: "9", node_id: "AIR-MONITOR-03", timestamp: "2026-08-27T13:00:00Z", water_level: null, rainfall: null, temperature: 32.5, humidity: 61.2, smoke_level: null, air_quality: 228, soil_moisture: null, source: "mock", simulation: true },
    { id: "10", node_id: "AIR-MONITOR-03", timestamp: "2026-08-27T13:15:00Z", water_level: null, rainfall: null, temperature: 33.1, humidity: 59.8, smoke_level: null, air_quality: 278, soil_moisture: null, source: "mock", simulation: true },
  ],
};

// Mock predictions generated from sensor evaluations
export const MOCK_PREDICTIONS: Prediction[] = [
  {
    id: "1",
    node_id: "FLOOD-01",
    timestamp: "2026-08-27T13:30:00Z",
    hazard: "flood",
    risk_score: 0.87,
    severity: "HIGH",
    reason: "Water level rising at 3.1 cm/min with sustained heavy rainfall (46.2 mm/hr) indicates active flood development.",
    recommended_action: "Issue flood warning for downstream areas. Monitor water level every 2 minutes.",
    prediction_minutes: 15,
    model_provider: "mock-evaluator",
    model_name: "prototype-v1",
    evaluation_version: "prototype-v1",
    created_at: "2026-08-27T13:30:05Z",
  },
  {
    id: "2",
    node_id: "FIRE-ENV-02",
    timestamp: "2026-08-27T13:30:00Z",
    hazard: "fire",
    risk_score: 0.93,
    severity: "CRITICAL",
    reason: "Smoke level rising rapidly from 120ppm to 1800ppm with temperature spike to 48.3°C indicates structural fire risk.",
    recommended_action: "Evacuate perimeter. Deploy fire suppression teams to coordinate 2.",
    prediction_minutes: 8,
    model_provider: "mock-evaluator",
    model_name: "llama-3.1-8b-instant",
    evaluation_version: "prototype-v1",
    created_at: "2026-08-27T13:30:05Z",
  },
];

// Mock alerts
export const MOCK_ALERTS: Alert[] = [
  {
    id: "1",
    node_id: "FLOOD-01",
    timestamp: "2026-08-27T13:30:05Z",
    hazard: "flood",
    severity: "HIGH",
    message: "High flood risk detected. Water level rising at 3.1 cm/min.",
    risk_score: 0.87,
    acknowledged: false,
    acknowledged_at: null,
    created_at: "2026-08-27T13:30:05Z",
  },
  {
    id: "2",
    node_id: "FIRE-ENV-02",
    timestamp: "2026-08-27T13:30:05Z",
    hazard: "fire",
    severity: "CRITICAL",
    message: "Critical fire risk. Smoke concentration 1800ppm, temperature 48.3°C.",
    risk_score: 0.93,
    acknowledged: false,
    acknowledged_at: null,
    created_at: "2026-08-27T13:30:05Z",
  },
];

// Mock nodes with predicted severity (for map markers)
export const MOCK_NODES_WITH_PREDICTION: Node[] = MOCK_NODES.map((node) => {
  // Find the latest prediction for this node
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

/** Mock API - used when NEXT_PUBLIC_MOCK_MODE=true */
export const mockApi = {
  nodes: {
    list: async (): Promise<Node[]> => MOCK_NODES_WITH_PREDICTION,
    get: async (nodeId: string): Promise<Node | null> =>
      MOCK_NODES_WITH_PREDICTION.find((n) => n.node_id === nodeId) ?? null,
  },
  telemetry: {
    latest: async (): Promise<SensorReading[]> => {
      const readings: SensorReading[] = [];
      for (const nodeId of ["FLOOD-01", "FIRE-ENV-02", "AIR-MONITOR-03"]) {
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
      node_count: 3,
      online_nodes: 3,
      offline_nodes: 0,
      active_alerts: MOCK_ALERTS.length,
      timestamp: new Date().toISOString(),
    }),
  },
};