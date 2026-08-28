import type { Prediction } from "@/types/api";

export interface SubmitPredictionInput {
  node_id: string;
  timestamp: string;
  hazard: string;
  risk_score: number;
  severity: string;
  reason: string;
  recommended_action: string;
  prediction_minutes?: number | null;
  model_provider?: string | null;
  model_name?: string | null;
  evaluation_version?: string | null;
}

export async function submitPrediction(
  input: SubmitPredictionInput
): Promise<Prediction> {
  const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";

  const body = {
    node_id: input.node_id,
    timestamp: input.timestamp,
    hazard: input.hazard,
    risk_score: input.risk_score,
    severity: input.severity,
    reason: input.reason,
    recommended_action: input.recommended_action,
    prediction_minutes: input.prediction_minutes,
    model_provider: input.model_provider,
    model_name: input.model_name,
    evaluation_version: input.evaluation_version,
  };

  const res = await fetch(`${BASE_URL}/predictions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.detail || `API error ${res.status}: ${res.statusText}`
    );
  }

  return res.json() as Promise<Prediction>;
}
