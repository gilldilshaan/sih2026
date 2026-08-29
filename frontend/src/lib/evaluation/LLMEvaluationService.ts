import { mockEvaluationService } from "./MockEvaluationService";
import type {
  EvaluationInput,
  EvaluationResult,
  EvaluationSource,
  Hazard,
  Severity,
} from "./schemas";
import type { EvaluationError } from "./EvaluationError";
import {
  calculateRateOfRise,
  calculateTrendDirection,
  calculateTimeSinceLastReading,
} from "@/lib/features/preprocessing";
import type { SensorReading } from "@/types/api";

/**
 * Evaluation controller — the hybrid edge/LLM flow:
 *
 *   telemetry ──▶ local assessment (always, immediate)
 *                     │
 *            significant change? ──▶ POST /api/evaluate ──▶ LLM (server-side)
 *                     │ no / offline
 *                     ▼
 *             local result stays authoritative
 *
 * The LLM never runs per raw reading: calls are debounced and only made
 * when risk/severity/hazard changes significantly. If the backend or the
 * provider is unreachable, the local assessment keeps monitoring alive.
 */

export type EvaluationRunStatus =
  | "local_inference"
  | "llm_enhanced"
  | "evaluating"
  | "api_unavailable"
  | "offline";

export interface EvaluationRun {
  result: EvaluationResult;
  source: EvaluationSource;
  status: EvaluationRunStatus;
  error?: string;
}

const DEBOUNCE_MS = 10_000;
const SIGNIFICANT_RISK_DELTA = 0.15;

class LLMEvaluationService {
  private lastLLMAt = 0;
  private lastResult: EvaluationResult | null = null;

  /** Local/edge assessment — deterministic, always available. */
  async assessLocally(input: EvaluationInput): Promise<EvaluationRun> {
    const result = await mockEvaluationService.evaluate(input);
    return { result, source: "local", status: "local_inference" };
  }

  /**
   * Run the hybrid flow: local result immediately, then ask the backend
   * for an LLM-enhanced assessment only when the situation changed
   * significantly and the debounce window has elapsed.
   */
  async runEvaluation(input: EvaluationInput): Promise<EvaluationRun> {
    const local = await this.assessLocally(input);

    const significant =
      !this.lastResult ||
      Math.abs(local.result.risk_score - this.lastResult.risk_score) >=
        SIGNIFICANT_RISK_DELTA ||
      local.result.severity !== this.lastResult.severity ||
      local.result.hazard !== this.lastResult.hazard;

    if (!significant || Date.now() - this.lastLLMAt < DEBOUNCE_MS) {
      return local;
    }

    this.lastLLMAt = Date.now();
    try {
      const res = await fetch("/api/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input }),
      });
      if (!res.ok) {
        throw new Error(`evaluate endpoint returned ${res.status}`);
      }
      const data = await res.json();
      if (!data?.ok || !data.result) {
        throw new Error(data?.message || "evaluation endpoint failed");
      }
      this.lastResult = data.result as EvaluationResult;
      const source: EvaluationSource = data.source === "llm" ? "llm" : "local";
      return {
        result: data.result as EvaluationResult,
        source,
        status: source === "llm" ? "llm_enhanced" : "local_inference",
      };
    } catch (error) {
      const offline = typeof navigator !== "undefined" && !navigator.onLine;
      return {
        ...local,
        status: offline ? "offline" : "api_unavailable",
        error: error instanceof Error ? error.message : String(error).slice(0, 140),
      };
    }
  }
}

export const evaluationService = new LLMEvaluationService();

/**
 * Build the EvaluationInput contract from a raw sensor reading plus
 * derived edge features (rate of rise, trend, staleness) computed by the
 * preprocessing pipeline.
 */
export function buildEvaluationInput(
  reading: SensorReading,
  history: SensorReading[] = []
): EvaluationInput {
  const series = history.length >= 2 ? history : [];
  return {
    node_id: reading.node_id,
    timestamp: reading.timestamp,
    water_level: reading.water_level,
    rainfall: reading.rainfall,
    temperature: reading.temperature,
    humidity: reading.humidity,
    smoke_level: reading.smoke_level,
    air_quality: reading.air_quality,
    soil_moisture: reading.soil_moisture,
    rate_of_rise: series.length > 0 ? calculateRateOfRise(series) : null,
    rainfall_rate_change: null,
    water_level_trend: series.length > 0 ? calculateTrendDirection(series) : null,
    time_since_last_reading_minutes:
      series.length > 0 ? calculateTimeSinceLastReading(series) : null,
  };
}

export type { EvaluationError, EvaluationInput, EvaluationResult, Hazard, Severity };
