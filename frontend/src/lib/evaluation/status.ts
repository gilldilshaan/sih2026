import type { EvaluationResult, Hazard, Severity } from "./schemas";

export type EvaluationStatus = "success" | "unavailable" | "error" | "no_prediction";

export interface EvaluationState {
  status: EvaluationStatus;
  hazard: Hazard | null;
  riskScore: number | null;
  severity: Severity | null;
  reason: string | null;
  recommendedAction: string | null;
}

export const INITIAL_EVALUATION_STATE: EvaluationState = {
  status: "no_prediction",
  hazard: null,
  riskScore: null,
  severity: null,
  reason: null,
  recommendedAction: null,
};

export function evaluationReducer(
  state: EvaluationState,
  action: { type: string; payload?: Partial<EvaluationResult> | null }
): EvaluationState {
  switch (action.type) {
    case "evaluation_success":
      return {
        status: "success",
        hazard: action.payload?.hazard ?? null,
        riskScore: action.payload?.risk_score ?? null,
        severity: action.payload?.severity ?? null,
        reason: action.payload?.reason ?? null,
        recommendedAction: action.payload?.recommended_action ?? null,
      };
    case "evaluation_unavailable":
      return {
        status: "unavailable",
        hazard: null,
        riskScore: null,
        severity: null,
        reason: "Evaluation service unavailable",
        recommendedAction: null,
      };
    case "evaluation_error":
      return {
        status: "error",
        hazard: null,
        riskScore: null,
        severity: null,
        reason: "Evaluation failed",
        recommendedAction: null,
      };
    case "no_prediction":
      return {
        ...state,
        status: "no_prediction",
      };
    default:
      return state;
  }
}
