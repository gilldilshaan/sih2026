"use client";

import { useState, useCallback, useEffect } from "react";
import { RiskIndicator } from "@/components/shared/RiskIndicator";
import { InsightCard } from "@/components/shared/InsightCard";
import { getRiskLevelConfig, COLORS } from "@/lib/design-system/tokens";
import { MagicWandIcon, DrawingPinIcon, CalendarIcon, CheckIcon, ClockIcon, Cross2Icon } from "@radix-ui/react-icons";

type StepStatus = "pending" | "running" | "completed";

type SignalImpact = "low" | "medium" | "high" | "critical";

// Mock prediction steps
const PREDICTION_STEPS: { id: number; label: string; status: StepStatus }[] = [
  { id: 1, label: "Validating coordinates", status: "pending" },
  { id: 2, label: "Generating seasonal features", status: "pending" },
  { id: 3, label: "Retrieving environmental indicators", status: "pending" },
  { id: 4, label: "Evaluating terrain context", status: "pending" },
  { id: 5, label: "Running risk model", status: "pending" },
  { id: 6, label: "Generating explanation", status: "pending" },
];

// Mock environmental signals
const ENVIRONMENTAL_SIGNALS: {
  id: number;
  title: string;
  description: string;
  impact: SignalImpact;
}[] = [
  {
    id: 1,
    title: "LOW RECENT RAINFALL",
    description: "30-day rainfall is below the historical median for this region.",
    impact: "high",
  },
  {
    id: 2,
    title: "SEASONAL CONDITIONS",
    description: "The selected date falls within a historically higher-risk seasonal period.",
    impact: "medium",
  },
  {
    id: 3,
    title: "LOCAL ENVIRONMENT",
    description: "Current environmental indicators are consistent with elevated dry conditions.",
    impact: "medium",
  },
];

// Mock feature contributions
const FEATURE_CONTRIBUTIONS = [
  { name: "era5_rain_30d", value: 95, description: "30-day rainfall history" },
  { name: "era5_rain_7d", value: 88, description: "7-day rainfall history" },
  { name: "month_sin", value: 82, description: "Seasonal pattern" },
  { name: "era5_rain_1d_lag1", value: 75, description: "Recent rainfall" },
  { name: "terrain_elevation", value: 65, description: "Elevation factor" },
  { name: "temperature", value: 58, description: "Temperature indicator" },
];

const INPUT_CLASS =
  "w-full rounded-xl border-hairline bg-white/[0.02] px-3 py-2 text-sm text-foreground placeholder:text-muted outline-none transition-colors focus:border-primary/40";

export default function PredictionPage() {
  const [step, setStep] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [prediction, setPrediction] = useState<{
    score: number;
    level: string;
    threshold: number;
    interpretation: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [location, setLocation] = useState("");
  const [coordinates, setCoordinates] = useState({ lat: "", lng: "" });
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);

  // Simulate prediction
  const runPrediction = useCallback(() => {
    if (!location && (!coordinates.lat || !coordinates.lng)) {
      setError("Please enter a location or coordinates");
      return;
    }

    setIsLoading(true);
    setError(null);
    setPrediction(null);
    setStep(0);

    // Simulate progress
    const steps = [...PREDICTION_STEPS];
    let currentStep = 0;

    const interval = setInterval(() => {
      if (currentStep < steps.length) {
        steps[currentStep].status = "completed";
        setStep(currentStep + 1);
        currentStep++;
      } else {
        clearInterval(interval);
        setIsLoading(false);

        // Generate mock prediction
        const mockScore = Math.floor(Math.random() * 70) + 30;
        setPrediction({
          score: mockScore,
          level: mockScore >= 70 ? "high" : mockScore >= 42 ? "moderate" : "low",
          threshold: 42,
          interpretation: mockScore >= 70
            ? "Environmental conditions for this location and date are associated with elevated wildfire risk. Immediate monitoring and preparedness are recommended."
            : mockScore >= 42
              ? "Environmental conditions indicate moderate wildfire risk. Continue monitoring and consider preventive measures."
              : "Current environmental conditions suggest low wildfire risk. Continue normal monitoring procedures.",
        });
      }
    }, 800);

    return () => clearInterval(interval);
  }, [location, coordinates]);

  // Update steps status
  const stepsWithStatus = useCallback(() => {
    return PREDICTION_STEPS.map((s, i) => ({
      ...s,
      status: i < step ? "completed" : i === step ? "current" : "pending",
    }));
  }, [step]);

  const riskConfig = prediction ? getRiskLevelConfig(prediction.score) : null;

  return (
    <div className="page">
      {/* Page Header */}
      <div className="page-header">
        <div className="eyebrow">
          <span className="dot dot-ok" />
          FIRE RISK INTELLIGENCE
        </div>
        <h1 className="page-header-title">AI FIRE RISK PREDICTION</h1>
        <p className="page-header-subtitle">
          Generate wildfire risk estimates using AI analysis of environmental, seasonal, and geographic indicators.
        </p>
      </div>

      {/* Prediction Workflow */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 lg:gap-10 mb-16">
        {/* Input Panel */}
        <div className="card">
          <div className="mb-8">
            <h2 className="section-title text-lg mb-3">INPUT</h2>
            <p className="text-muted text-body">
              The system evaluates available environmental, seasonal and geographic indicators.
            </p>
          </div>

          <div className="space-y-8">
            {/* Location Input */}
            <div className="space-y-3">
              <label className="label-mono text-sm">LOCATION</label>
              <input
                type="text"
                placeholder="Search location (district, city, region)"
                value={location}
                onChange={(e) => {
                  setLocation(e.target.value);
                  setCoordinates({ lat: "", lng: "" });
                }}
                className={INPUT_CLASS}
              />
              <p className="text-muted text-meta">Or enter coordinates manually</p>
            </div>

            {/* Coordinates Input */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="label-mono text-sm">LATITUDE</label>
                <input
                  type="number"
                  placeholder="e.g., 23.35"
                  value={coordinates.lat}
                  onChange={(e) => setCoordinates({ ...coordinates, lat: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="space-y-2">
                <label className="label-mono text-sm">LONGITUDE</label>
                <input
                  type="number"
                  placeholder="e.g., 85.33"
                  value={coordinates.lng}
                  onChange={(e) => setCoordinates({ ...coordinates, lng: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            {/* Date Input */}
            <div className="space-y-3">
              <label className="label-mono text-sm">PREDICTION DATE</label>
              <div className="relative">
                <CalendarIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className={`${INPUT_CLASS} pl-9`}
                />
              </div>
            </div>

            {/* Action Button */}
            <button
              onClick={runPrediction}
              disabled={isLoading}
              className="btn btn-primary w-full justify-center py-3 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <>
                  <ClockIcon className="w-5 h-5 animate-spin" />
                  <span>ANALYZING...</span>
                </>
              ) : (
                <>
                  <MagicWandIcon className="w-5 h-5" />
                  <span>ANALYZE FIRE RISK</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Prediction Result */}
        <div className="lg:col-span-2">
          {error && (
            <div className="error-state">
              <div className="error-state-icon">
                <Cross2Icon className="w-8 h-8" />
              </div>
              <h3 className="error-state-title">{error}</h3>
              <p className="error-state-description">
                Please provide a valid location or coordinates to proceed.
              </p>
            </div>
          )}

          {isLoading && !prediction && (
            <div className="card">
              <div className="mb-8">
                <h2 className="section-title text-lg mb-3">ANALYZING LOCATION</h2>
                <p className="text-muted text-body">
                  Processing environmental data and running AI model...
                </p>
              </div>

              <div className="progress-indicator">
                {stepsWithStatus().map((s) => (
                  <div key={s.id} className="progress-step">
                    <div className={`progress-step-icon ${s.status}`}>
                      {s.status === "completed" && <CheckIcon className="w-4 h-4" />}
                      {s.status === "current" && (
                        <div className="w-2 h-2 bg-[#0B1210] rounded-full animate-pulse" />
                      )}
                    </div>
                    <span className={`progress-step-label ${s.status}`}>
                      {s.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {prediction && (
            <div className="space-y-8">
              {/* Result Card */}
              <div className="card text-center">
                <div className="mb-8">
                  <span className="label-mono text-sm">FIRE RISK ESTIMATE</span>
                </div>

                <div className="mb-8 flex items-center justify-center">
                  <div className="inline-flex items-center justify-center rounded-2xl border-hairline bg-white/[0.02] px-12 py-10">
                    <RiskIndicator score={prediction.score} size="large" showLabel />
                  </div>
                </div>

                <div className="mb-8">
                  <div className="num text-4xl font-bold tracking-tight text-foreground">
                    {prediction.score.toFixed(1)}%
                  </div>
                  <span className="card-heading text-xl" style={{ color: riskConfig?.color }}>
                    {riskConfig?.shortLabel}
                  </span>
                </div>

                {/* Threshold Bar */}
                <div className="mb-8">
                  <div className="relative mx-auto h-1.5 w-full max-w-md rounded-full bg-white/[0.05]">
                    <div
                      className="absolute inset-y-0 left-0 rounded-full"
                      style={{
                        width: `${Math.min(prediction.score, 100)}%`,
                        backgroundColor: riskConfig?.color,
                      }}
                    />
                    <div
                      className="absolute top-1/2 -translate-y-1/2 h-3 w-px bg-foreground/70"
                      style={{ left: `${Math.min(prediction.threshold, 100)}%` }}
                    />
                  </div>
                  <div className="mx-auto mt-2 flex max-w-md justify-between">
                    <span className="label-mono text-[10px]">SCORE</span>
                    <span className="label-mono text-[10px]">THRESHOLD · {prediction.threshold}%</span>
                  </div>
                </div>

                <div className="pt-8 border-t border-hairline">
                  <span className="label-mono text-sm mb-6 block">MODEL DECISION</span>
                  <p className="text-body-large">
                    {prediction.score >= prediction.threshold
                      ? "Above Alert Threshold"
                      : "Below Alert Threshold"}
                  </p>
                  <div className="mx-auto mt-8 grid max-w-md grid-cols-2 gap-4">
                    <div className="rounded-2xl border-hairline bg-white/[0.02] p-4">
                      <span className="label-mono text-sm">THRESHOLD</span>
                      <div className="num mt-1 text-body-large">{prediction.threshold}%</div>
                    </div>
                    <div className="rounded-2xl border-hairline bg-white/[0.02] p-4">
                      <span className="label-mono text-sm">PROBABILITY</span>
                      <div className="num mt-1 text-body-large">{prediction.score.toFixed(1)}%</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Risk Interpretation */}
              <div className="card">
                <h3 className="card-heading mb-6">RISK INTERPRETATION</h3>
                <p className="body-text">{prediction.interpretation}</p>
              </div>
            </div>
          )}

          {!isLoading && !prediction && !error && (
            <div className="empty-state">
              <div className="empty-state-icon">
                <MagicWandIcon className="w-8 h-8" />
              </div>
              <h3 className="empty-state-title">No prediction yet</h3>
              <p className="empty-state-description">
                Select a location and date to generate an AI-assisted wildfire risk estimate.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* AI Insights Panel */}
      {prediction && (
        <section className="mb-16">
          <div className="section-header">
            <div className="section-header-left">
              <h2 className="section-title">WHY THIS RISK?</h2>
              <p className="text-muted mt-2">
                AI Model Insights - These indicators describe patterns associated with the model's prediction
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {ENVIRONMENTAL_SIGNALS.map((signal, index) => (
              <InsightCard
                key={signal.id}
                number={String(index + 1).padStart(2, '0')}
                title={signal.title}
                description={signal.description}
                impact={signal.impact}
              />
            ))}
          </div>

          <div className="mt-6 pt-6 border-t border-hairline text-muted text-meta">
            These indicators describe patterns associated with the model's prediction and should not be interpreted as direct causal relationships.
          </div>
        </section>
      )}

      {/* Feature Contributions */}
      {prediction && (
        <section className="mb-16">
          <div className="section-header">
            <div className="section-header-left">
              <h2 className="section-title">MODEL FEATURE CONTRIBUTION</h2>
              <p className="text-muted mt-2">
                Top environmental signals influencing the prediction
              </p>
            </div>
          </div>

          <div className="card">
            <div className="space-y-6">
              {FEATURE_CONTRIBUTIONS.map((feature) => (
                <div key={feature.name} className="flex items-center gap-4">
                  <span className="label-mono w-40 text-left">{feature.name}</span>
                  <div className="flex-1 h-1.5 rounded-full bg-white/[0.04] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-primary/50 to-primary transition-all duration-500"
                      style={{ width: `${feature.value}%` }}
                    />
                  </div>
                  <span className="num w-12 text-right text-sm">{feature.value}%</span>
                  <span className="text-muted text-meta hidden md:block">{feature.description}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}