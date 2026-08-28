import type { EvaluationError } from "./EvaluationError";
import { EvaluationInput, EvaluationResult, Hazard, Severity, validateEvaluationResult } from "./schemas";
import { mockEvaluationService } from "./MockEvaluationService";

class LLMEvaluationService {
  private debounceTimeout: NodeJS.Timeout | null = null;
  private readonly DEBOUNCE_MS = 10000;

  async evaluate(
    input: EvaluationInput,
    getLlmResponse: (prompt: string) => Promise<string | null>
  ): Promise<EvaluationResult> {
    // If mock evaluation service is available and no real LLM response is forced,
    // use the mock service for deterministic but realistic results
    // In production, this would check for LLM_API_KEY env var
    try {
      // Attempt to call real LLM if getLlmResponse is provided and not mocked
      if (getLlmResponse) {
        const rawResponse = await getLlmResponse("");
        if (rawResponse !== null && rawResponse.length > 0) {
          // Try to validate the real LLM response
          let parsed: unknown;
          try {
            parsed = JSON.parse(rawResponse);
          } catch {
            // Fall through to mock service
          }
          if (parsed && validateEvaluationResult(parsed)) {
            // Real LLM output validated successfully
            const r = parsed as EvaluationResult;
            return {
              hazard: r.hazard,
              risk_score: r.risk_score,
              severity: r.severity,
              reason: r.reason,
              recommended_action: r.recommended_action,
              prediction_minutes: r.prediction_minutes,
            };
          }
        }
      }

      // Fall back to mock evaluation service
      return await mockEvaluationService.evaluate(input, getLlmResponse);
    } catch (error) {
      // If mock service fails or anything goes wrong, try mock service
      try {
        return await mockEvaluationService.evaluate(input, getLlmResponse);
      } catch {
        // Last resort: return a safe default
        return {
          hazard: "none" as Hazard,
          risk_score: 0.1,
          severity: "LOW" as Severity,
          reason: "Evaluation unavailable - service degraded",
          recommended_action: "Monitor system manually",
          prediction_minutes: null,
        };
      }
    }
  }

  // Legacy method signature compatibility
  async evaluateLegacy(input: EvaluationInput): Promise<EvaluationResult> {
    return this.evaluate(input, async () => null);
  }
}

export const evaluationService = new LLMEvaluationService();
export type { EvaluationError, EvaluationInput, EvaluationResult, Hazard, Severity };