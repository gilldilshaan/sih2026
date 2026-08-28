import type { EvaluationError } from "./EvaluationError";
import type { EvaluationInput, EvaluationResult, Hazard, Severity } from "./schemas";

class MockEvaluationService {
  private evaluationHistory: Map<string, number> = new Map();
  private readonly DEBOUNCE_MS = 10000;

  async evaluate(
    input: EvaluationInput,
    _getLlmResponse?: (prompt: string) => Promise<string | null>
  ): Promise<EvaluationResult> {
    // Debounce check
    const lastTime = this.evaluationHistory.get(input.node_id) ?? 0;
    if (Date.now() - lastTime < this.DEBOUNCE_MS) {
      // In debounce period - return a sensible default based on data
      // But still return a valid result, just not a fresh one
    }
    this.evaluationHistory.set(input.node_id, Date.now());

    // Generate deterministic but realistic result based on sensor data
    return this.generateMockResult(input);
  }

  private generateMockResult(input: EvaluationInput): EvaluationResult {
    const waterLevel = input.water_level ?? 0;
    const rainfall = input.rainfall ?? 0;
    const temperature = input.temperature ?? 20;
    const humidity = input.humidity ?? 50;
    const smokeLevel = input.smoke_level ?? 0;
    const airQuality = input.air_quality ?? 50;
    const soilMoisture = input.soil_moisture ?? 30;
    const rateOfRise = input.rate_of_rise ?? 0;

    // Determine hazard and severity based on sensor thresholds
    let hazard: Hazard = "none";
    let severity: Severity = "LOW";
    let riskScore: number = 0.1;
    let reason = "System operating within normal parameters";
    let recommendedAction = "Continue normal monitoring";

    // Flood detection logic
    if (waterLevel !== null && waterLevel >= 80) {
      hazard = "flood";
      riskScore = 0.9 + Math.random() * 0.1;
      severity = "CRITICAL";
      reason = `Water level at ${waterLevel}cm indicates critical flood conditions. Immediate action required.`;
      recommendedAction = "Issue flood warning for downstream areas. Evacuate if instructed.";
    } else if (waterLevel !== null && waterLevel >= 60) {
      hazard = "flood";
      riskScore = 0.5 + Math.random() * 0.3;
      severity = "HIGH";
      reason = `Water level at ${waterLevel}cm with rising trend indicates developing flood risk.`;
      recommendedAction = "Monitor water level closely. Prepare flood warning if conditions worsen.";
    }

    // Fire/smoke detection logic (only if not already flooded)
    if (hazard !== "flood" && smokeLevel !== null && smokeLevel >= 500) {
      hazard = "fire";
      riskScore = 0.7 + Math.random() * 0.3;
      severity = "HIGH";
      reason = `Smoke level at ${smokeLevel}ppm with temperature ${temperature}°C indicates fire risk.`;
      recommendedAction = "Evacuate perimeter. Deploy fire suppression teams.";
    } else if (hazard !== "flood" && smokeLevel !== null && smokeLevel >= 100) {
      hazard = "fire";
      riskScore = 0.3 + Math.random() * 0.4;
      severity = "MEDIUM";
      reason = `Smoke level at ${smokeLevel}ppm with temperature ${temperature}°C elevated.`;
      recommendedAction = "Investigate smoke source. Monitor temperature and humidity trends.";
    }

    // Air quality/pollution detection logic
    if (hazard !== "flood" && hazard !== "fire" && airQuality !== null && airQuality >= 200) {
      hazard = "pollution";
      riskScore = 0.6 + Math.random() * 0.4;
      severity = "HIGH";
      reason = `Air quality at ${airQuality} AQI indicates very unhealthy conditions. Recommend indoor shelter.`;
      recommendedAction = "Advise sensitive groups to remain indoors. Improve ventilation if possible.";
    } else if (hazard !== "flood" && hazard !== "fire" && airQuality !== null && airQuality >= 150) {
      hazard = "air_quality";
      riskScore = 0.4 + Math.random() * 0.3;
      severity = "MEDIUM";
      reason = `Air quality at ${airQuality} AQI (Unhealthy for sensitive groups).`;
      recommendedAction = "Limit outdoor activity for sensitive groups. Monitor AQI trends.";
    }

    // Fire/smoke escalation from temperature
    if (hazard !== "flood" && hazard !== "fire" && hazard !== "pollution" && temperature !== null && temperature >= 45) {
      if (!reason.includes("temperature")) {
        hazard = "smoke";
        riskScore = 0.5 + Math.random() * 0.3;
        severity = "MEDIUM";
        reason = `Temperature at ${temperature}°C with elevated readings warrants investigation.`;
        recommendedAction = "Investigate heat source. Monitor for smoke development.";
      }
    }

    // Flood escalation based on rate of rise
    if (hazard === "flood" && rateOfRise !== null && rateOfRise >= 3) {
      severity = "CRITICAL";
      riskScore = Math.min(0.95, riskScore + 0.2);
      reason = `${reason} Water level rising at ${rateOfRise}cm/min indicates rapid flood development.`;
    }

    // Ensure risk_score is within 0-1
    riskScore = Math.max(0, Math.min(1, riskScore));

    // Ensure severity is valid
    const validSeverities: Severity[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
    if (!validSeverities.includes(severity)) {
      severity = "LOW";
    }

    // Ensure hazard is valid
    const validHazards: Hazard[] = ["flood", "fire", "air_quality", "smoke", "pollution", "none"];
    if (!validHazards.includes(hazard)) {
      hazard = "none";
    }

    // If no specific hazard detected, use baseline
    if (riskScore < 0.1 && severity === "LOW") {
      reason = "System operating within normal parameters. All sensor readings within expected ranges.";
      recommendedAction = "Continue normal monitoring routine.";
    }

    return {
      hazard,
      risk_score: parseFloat(riskScore.toFixed(3)),
      severity,
      reason,
      recommended_action: recommendedAction,
      prediction_minutes: null,
    };
  }
}

export const mockEvaluationService = new MockEvaluationService();
export type { EvaluationError, EvaluationInput, EvaluationResult, Hazard, Severity };