export type NodeStatus = "online" | "offline" | "degraded" | "unknown";
export type Severity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type Hazard =
  | "flood"
  | "fire"
  | "air_quality"
  | "smoke"
  | "pollution"
  | "industrial"
  | "landslide"
  | "none";
export type EventType = "telemetry" | "prediction" | "alert" | "node_status" | "system_status";

export interface Node {
  id: string;
  node_id: string;
  name: string;
  node_type: string;
  latitude: number;
  longitude: number;
  status: NodeStatus;
  battery_level: number | null;
  signal_strength: number | null;
  created_at: string;
  updated_at: string;
}

export interface SensorReading {
  id?: string;
  node_id: string;
  timestamp: string;
  water_level: number | null;
  rainfall: number | null;
  temperature: number | null;
  humidity: number | null;
  smoke_level: number | null;
  air_quality: number | null;
  soil_moisture: number | null;
  source: string;
  simulation: boolean;
}

export interface Prediction {
  id: string;
  node_id: string;
  timestamp: string;
  hazard: Hazard;
  risk_score: number;
  severity: Severity;
  reason: string;
  recommended_action: string;
  prediction_minutes: number | null;
  model_provider: string | null;
  model_name: string | null;
  evaluation_version: string | null;
  created_at: string;
}

export interface Alert {
  id: string;
  node_id: string;
  timestamp: string;
  hazard: Hazard;
  severity: Severity;
  message: string;
  risk_score: number | null;
  acknowledged: boolean;
  acknowledged_at: string | null;
  created_at: string;
}

export interface WebSocketEvent {
  type: EventType;
  timestamp: string;
  data: Record<string, unknown>;
}
