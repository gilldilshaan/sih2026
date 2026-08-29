/** Typed client for the SentinelGrid ML inference service (FastAPI backend).

This is the frontend boundary to the trained edge model: it POSTs station
sensor data to `POST /predict`, reads `GET /health` for model status, and
normalizes transport failures (offline / timeout / invalid response) into a
single typed error. It never fabricates a prediction.
*/

export type InferenceRiskLevel =
  | "LOW"
  | "MEDIUM"
  | "HIGH"
  | "CRITICAL"
  | "INDICATIVE"
  | (string & {});

export interface InferencePrediction {
  station_id: string;
  prediction: string;
  risk_level: InferenceRiskLevel;
  risk_score: number;
  probabilities: { high_stage_event: number; no_high_stage_event: number };
  threshold_used: number;
  timestamp: string;
  model_version: string;
  model_name: string;
  station_known: boolean;
  horizon_hours: number;
  features_imputed: string[];
  history_hours: number;
}

export interface InferenceHealth {
  status: string;
  model_loaded: boolean;
  model_version: string;
  model_name: string;
  inference_ready: boolean;
  stations_registered: number;
  feature_count: number;
  artifact_dir: string;
}

export interface SensorReadingInput {
  timestamp: string;
  water_level?: number | null;
  rainfall?: number | null;
}

export interface PredictionRequest {
  station_id: string;
  timestamp?: string;
  water_level?: number | null;
  rainfall?: number | null;
  readings?: SensorReadingInput[];
}

/** UI-facing state machine for the model connection. */
export type InferenceStatus =
  | { state: "loading" }
  | { state: "online"; prediction: InferencePrediction }
  | { state: "error"; message: string };

export class InferenceServiceError extends Error {}

const BASE_URL = process.env.NEXT_PUBLIC_ML_API_URL ?? "http://127.0.0.1:8001";
const TIMEOUT_MS = 8000;

async function request<T>(path: string, init?: RequestInit & { timeoutMs?: number }): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), init?.timeoutMs ?? TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, { ...init, signal: controller.signal });
  } catch (error) {
    clearTimeout(timer);
    const aborted = error instanceof DOMException && error.name === "AbortError";
    throw new InferenceServiceError(
      aborted ? "inference service timed out" : "inference service is unreachable"
    );
  }
  clearTimeout(timer);
  if (!response.ok) {
    throw new InferenceServiceError(`inference service returned ${response.status}`);
  }
  return (await response.json()) as T;
}

function validatePrediction(data: unknown): InferencePrediction {
  const d = data as Partial<InferencePrediction>;
  if (
    !d ||
    typeof d.risk_score !== "number" ||
    !Number.isFinite(d.risk_score) ||
    typeof d.risk_level !== "string" ||
    typeof d.model_version !== "string" ||
    typeof d.prediction !== "string"
  ) {
    throw new InferenceServiceError("invalid response received from inference service");
  }
  return d as InferencePrediction;
}

/** Score a station's current + historical telemetry through the ML model. */
export async function fetchPrediction(payload: PredictionRequest): Promise<InferencePrediction> {
  const data = await request<unknown>("/predict", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return validatePrediction(data);
}

/** Model health — used for the MODEL STATUS indicator. */
export async function fetchInferenceHealth(): Promise<InferenceHealth> {
  return request<InferenceHealth>("/health", { timeoutMs: 5000 });
}
