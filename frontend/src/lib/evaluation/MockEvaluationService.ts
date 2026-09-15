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

    // Deterministic band positioning: the score is a pure function of the
    // measurement (no randomness), so the same reading always scores the same.
    const bandScore = (value: number, lo: number, hi: number, outLo: number, outHi: number) =>
      outLo + Math.min(1, Math.max(0, (value - lo) / (hi - lo))) * (outHi - outLo);

    // Determine hazard and severity based on sensor thresholds
    let hazard: Hazard = "none";
    let severity: Severity = "LOW";
    let riskScore: number = 0.1;
    let reason = "System operating within normal parameters";
    let recommendedAction = "Continue normal monitoring";

    // Flood detection logic — stage in METRES above gauge zero, calibrated to
    // the pilot gauge (Jamshedpur CWC, datum 111.0 m, trained θ = 5.54 m).
    // The authoritative flood verdict always comes from the trained model;
    // these rules only power the offline local fallback.
    if (waterLevel !== null && waterLevel >= 5.54) {
      hazard = "flood";
      riskScore = bandScore(waterLevel, 5.54, 8.0, 0.75, 0.97);
      severity = "CRITICAL";
      reason = `Stage at ${waterLevel.toFixed(2)} m above gauge zero is above the trained flood threshold (5.54 m). Immediate action required.`;
      recommendedAction = "Issue flood warning for downstream areas. Evacuate if instructed.";
    } else if (waterLevel !== null && waterLevel >= 5.2) {
      hazard = "flood";
      riskScore = bandScore(waterLevel, 5.2, 5.54, 0.55, 0.74);
      severity = "HIGH";
      reason = `Stage at ${waterLevel.toFixed(2)} m and rising indicates developing flood risk.`;
      recommendedAction = "Monitor water level closely. Prepare flood warning if conditions worsen.";
    } else if (waterLevel !== null && waterLevel >= 4.9) {
      hazard = "flood";
      riskScore = bandScore(waterLevel, 4.9, 5.2, 0.3, 0.54);
      severity = "MEDIUM";
      reason = `Stage at ${waterLevel.toFixed(2)} m is elevated above the seasonal base flow.`;
      recommendedAction = "Maintain river watch; brief downstream panchayats if the rise continues.";
    }

    // Industrial gas/smoke anomaly (checked before generic fire rules)
    if (
      hazard !== "flood" && smokeLevel !== null && smokeLevel >= 600
    ) {
      hazard = "industrial";
      riskScore = bandScore(smokeLevel, 600, 1200, 0.78, 0.95);
      severity = "CRITICAL";
      reason = `ANOMALY DETECTION — gas/smoke index ${smokeLevel} ppm far above the site baseline. Immediate industrial safety response required.`;
      recommendedAction = "Isolate the source, evacuate the affected estate zone, notify the safety office.";
    } else if (hazard !== "flood" && smokeLevel !== null && smokeLevel >= 350) {
      hazard = "industrial";
      riskScore = bandScore(smokeLevel, 350, 600, 0.55, 0.76);
      severity = "HIGH";
      reason = `ANOMALY DETECTION — gas/smoke index ${smokeLevel} ppm well above the site baseline.`;
      recommendedAction = "Dispatch estate safety officer to verify stacks and scrubbers.";
    } else if (hazard !== "flood" && smokeLevel !== null && smokeLevel >= 250) {
      hazard = "industrial";
      riskScore = bandScore(smokeLevel, 250, 350, 0.35, 0.54);
      severity = "MEDIUM";
      reason = `ANOMALY DETECTION — gas/smoke index ${smokeLevel} ppm drifting above the 7-day baseline; within limits.`;
      recommendedAction = "Notify the estate safety office to verify stack scrubbers.";
    }

    // Fire/smoke detection logic (only if not already flooded/industrial)
    if (hazard !== "flood" && hazard !== "industrial" && smokeLevel !== null && smokeLevel >= 500) {
      hazard = "fire";
      riskScore = bandScore(smokeLevel, 500, 3000, 0.72, 0.96);
      severity = "HIGH";
      reason = `Smoke level at ${smokeLevel}ppm with temperature ${temperature}°C indicates fire risk.`;
      recommendedAction = "Evacuate perimeter. Deploy fire suppression teams.";
    } else if (hazard !== "flood" && hazard !== "industrial" && smokeLevel !== null && smokeLevel >= 100) {
      hazard = "fire";
      riskScore = bandScore(smokeLevel, 100, 500, 0.32, 0.68);
      severity = "MEDIUM";
      reason = `Smoke level at ${smokeLevel}ppm with temperature ${temperature}°C elevated.`;
      recommendedAction = "Investigate smoke source. Monitor temperature and humidity trends.";
    }

    // Landslide geo-threshold logic (soil saturation + triggering rain)
    if (hazard === "none" && soilMoisture >= 48 && (input.rainfall ?? 0) >= 10) {
      hazard = "landslide";
      riskScore = bandScore(soilMoisture, 48, 60, 0.75, 0.95);
      severity = "CRITICAL";
      reason = `GEO THRESHOLDS — soil moisture ${soilMoisture}% saturated with ${input.rainfall} mm/h triggering rain on the slope.`;
      recommendedAction = "Prevent slope access; alert the hill settlements below the array.";
    } else if (hazard === "none" && soilMoisture >= 44 && (input.rainfall ?? 0) >= 5) {
      hazard = "landslide";
      riskScore = bandScore(soilMoisture, 44, 48, 0.5, 0.72);
      severity = "HIGH";
      reason = `GEO THRESHOLDS — soil moisture ${soilMoisture}% with sustained rainfall; slope approaching saturation.`;
      recommendedAction = "Increase slope telemetry sampling; brief the local gram panchayat.";
    }

    // Air quality/pollution detection logic
    if (hazard !== "flood" && hazard !== "fire" && hazard !== "industrial" && hazard !== "landslide" && airQuality !== null && airQuality >= 200) {
      hazard = "pollution";
      riskScore = bandScore(airQuality, 200, 500, 0.62, 0.94);
      severity = "HIGH";
      reason = `Air quality at ${airQuality} AQI indicates very unhealthy conditions. Recommend indoor shelter.`;
      recommendedAction = "Advise sensitive groups to remain indoors. Improve ventilation if possible.";
    } else if (hazard !== "flood" && hazard !== "fire" && hazard !== "industrial" && hazard !== "landslide" && airQuality !== null && airQuality >= 150) {
      hazard = "air_quality";
      riskScore = bandScore(airQuality, 150, 200, 0.42, 0.66);
      severity = "MEDIUM";
      reason = `Air quality at ${airQuality} AQI (Unhealthy for sensitive groups).`;
      recommendedAction = "Limit outdoor activity for sensitive groups. Monitor AQI trends.";
    }

    // Fire/smoke escalation from temperature
    if (hazard !== "flood" && hazard !== "fire" && hazard !== "pollution" && temperature !== null && temperature >= 45) {
      if (!reason.includes("temperature")) {
        hazard = "smoke";
        riskScore = bandScore(waterLevel, 60, 80, 0.52, 0.8);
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
    const validHazards: Hazard[] = ["flood", "fire", "air_quality", "smoke", "pollution", "industrial", "landslide", "none"];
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
