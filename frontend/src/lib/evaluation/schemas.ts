export type Hazard =
  | "flood"
  | "fire"
  | "air_quality"
  | "smoke"
  | "pollution"
  | "industrial"
  | "landslide"
  | "none";
export type Severity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface EvaluationInput {
  node_id: string;
  timestamp: string;
  water_level: number | null;
  rainfall: number | null;
  temperature: number | null;
  humidity: number | null;
  smoke_level: number | null;
  air_quality: number | null;
  soil_moisture: number | null;
  rate_of_rise: number | null;
  rainfall_rate_change: number | null;
  water_level_trend: "rising" | "falling" | "stable" | null;
  time_since_last_reading_minutes: number | null;
}

export interface EvaluationResult {
  hazard: Hazard;
  risk_score: number;
  severity: Severity;
  reason: string;
  recommended_action: string;
  prediction_minutes: number | null;
  /** Optional provider confidence, normalized to [0, 1] when present. */
  confidence?: number | null;
}

/** Where an evaluation came from: the local/edge layer or the LLM backend. */
export type EvaluationSource = "local" | "llm";

export const ALLOWED_HAZARDS: Hazard[] = [
  "flood",
  "fire",
  "air_quality",
  "smoke",
  "pollution",
  "none",
];

export const ALLOWED_SEVERITIES: Severity[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];

export function isValidHazard(value: string): value is Hazard {
  return ALLOWED_HAZARDS.includes(value as Hazard);
}

export function isValidSeverity(value: string): value is Severity {
  return ALLOWED_SEVERITIES.includes(value as Severity);
}

export function validateEvaluationResult(
  result: unknown
): result is EvaluationResult {
  if (
    typeof result !== "object" ||
    result === null ||
    !("hazard" in result) ||
    !("risk_score" in result) ||
    !("severity" in result) ||
    !("reason" in result) ||
    !("recommended_action" in result)
  ) {
    return false;
  }

  const r = result as { risk_score: unknown; hazard: unknown; severity: unknown; reason: unknown; recommended_action: unknown };

  // Validate risk_score is a number in [0, 1]
  if (typeof r.risk_score !== "number" || isNaN(r.risk_score) || r.risk_score < 0 || r.risk_score > 1) {
    return false;
  }

  // Validate hazard is a known value
  if (!isValidHazard(r.hazard as string)) {
    return false;
  }

  // Validate severity is a known value
  if (!isValidSeverity(r.severity as string)) {
    return false;
  }

  // Validate reason is a non-empty string
  if (typeof r.reason !== "string" || r.reason.trim().length === 0) {
    return false;
  }

  // Validate recommended_action is a non-empty string
  if (typeof r.recommended_action !== "string" || r.recommended_action.trim().length === 0) {
    return false;
  }

  return true;
}

export function buildEvaluationPrompt(input: EvaluationInput): string {
  const features: string[] = [];

  if (input.water_level !== null) {
    features.push(`water_level: ${input.water_level}`);
  }
  if (input.rainfall !== null) {
    features.push(`rainfall: ${input.rainfall}`);
  }
  if (input.temperature !== null) {
    features.push(`temperature: ${input.temperature}`);
  }
  if (input.humidity !== null) {
    features.push(`humidity: ${input.humidity}`);
  }
  if (input.smoke_level !== null) {
    features.push(`smoke_level: ${input.smoke_level}`);
  }
  if (input.air_quality !== null) {
    features.push(`air_quality: ${input.air_quality}`);
  }
  if (input.soil_moisture !== null) {
    features.push(`soil_moisture: ${input.soil_moisture}`);
  }
  if (input.rate_of_rise !== null) {
    features.push(`rate_of_rise: ${input.rate_of_rise}`);
  }
  if (input.rainfall_rate_change !== null) {
    features.push(`rainfall_rate_change: ${input.rainfall_rate_change}`);
  }
  if (input.water_level_trend !== null) {
    features.push(`water_level_trend: ${input.water_level_trend}`);
  }
  if (input.time_since_last_reading_minutes !== null) {
    features.push(`time_since_last_reading_minutes: ${input.time_since_last_reading_minutes}`);
  }

  const featureString = features.join(", ");

  return `You are an environmental risk assessment assistant for a field monitoring system.

You will receive JSON data containing sensor readings and derived features from a field node.

Rules:
1. Only use the data provided. Do not invent values for fields that are null or absent.
2. If there is insufficient data to make a confident assessment, set risk_score to a low value (0.1-0.2) and severity to "LOW", and explain in the reason field that data is insufficient.
3. Do not invent specific numeric predictions beyond what the sensor trends support.
4. This output is decision support for human operators — do not claim certainty you do not have.
5. Output ONLY valid JSON matching the schema below. No preamble, no explanation, no markdown.

Output schema:
{
  "hazard": "flood | fire | air_quality | smoke | pollution | none",
  "risk_score": 0.0 to 1.0,
  "severity": "LOW | MEDIUM | HIGH | CRITICAL",
  "reason": "Concise explanation of what the data indicates and why this assessment was made.",
  "recommended_action": "Specific actionable recommendation for operators.",
  "prediction_minutes": null or integer estimate of when conditions may become critical
}

Input data: ${featureString}
`;
}
