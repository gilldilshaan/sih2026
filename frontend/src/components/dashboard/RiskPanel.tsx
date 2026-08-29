import type { Severity, Hazard } from "@/types/api";
import { SeverityBadge } from "@/components/shared/SeverityBadge";
import type { EvaluationRun, EvaluationRunStatus } from "@/lib/evaluation/LLMEvaluationService";
import type { InferencePrediction, InferenceStatus } from "@/lib/api/inference";

const RECENT_READING_THRESHOLD_MINUTES = 15;

const SEV_RAIL: Record<Severity, string> = {
  LOW: "border-l-ok",
  MEDIUM: "border-l-warn",
  HIGH: "border-l-high",
  CRITICAL: "border-l-crit",
};

const SEV_TEXT: Record<Severity, string> = {
  LOW: "text-ok",
  MEDIUM: "text-warn",
  HIGH: "text-high",
  CRITICAL: "text-crit",
};

const AI_STATUS_LABEL: Record<EvaluationRunStatus, string> = {
  local_inference: "Local inference",
  llm_enhanced: "LLM enhanced",
  evaluating: "Evaluating",
  api_unavailable: "API unavailable",
  offline: "Offline",
};

const ML_LEVEL_CLASS: Record<string, string> = {
  LOW: "text-ok",
  MEDIUM: "text-warn",
  MODERATE: "text-warn",
  HIGH: "text-high",
  CRITICAL: "text-crit",
  INDICATIVE: "text-faint",
};

function mlLevelLabel(level: string): string {
  return level === "MEDIUM" ? "MODERATE" : level.toUpperCase();
}

export function RiskPanel({
  severity,
  hazard,
  riskScore,
  reason,
  recommendedAction,
  hasPrediction,
  latestReadingTimestamp,
  aiRun,
  ml,
}: {
  severity: Severity | null;
  hazard: Hazard | null;
  riskScore: number | null;
  reason: string | null;
  recommendedAction: string | null;
  hasPrediction: boolean;
  latestReadingTimestamp: Date | null;
  aiRun?: EvaluationRun | null;
  ml?: InferenceStatus | null;
}) {
  const minutesSinceLastReading =
    latestReadingTimestamp !== null
      ? Math.max(
          0,
          (new Date().getTime() - latestReadingTimestamp.getTime()) / 60000
        )
      : null;

  return (
    <section className="panel flex flex-col p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="label-mono">Risk assessment</p>
        <div className="flex items-center gap-2">
          {aiRun && (
            <span
              className={`chip ${
                aiRun.status === "llm_enhanced" ? "border-primary/30 text-primary" : ""
              }`}
              title="Source of the local/LLM evaluation"
            >
              {AI_STATUS_LABEL[aiRun.status]}
            </span>
          )}
          {severity && <SeverityBadge severity={severity} />}
        </div>
      </div>

      {!hasPrediction && aiRun ? (
        /* No backend prediction — show the hybrid evaluation result instead. */
        <div className="mt-3 flex flex-1 flex-col">
          <div
            className={`rounded-lg border border-border border-l-2 bg-raised/40 px-4 py-4 ${
              SEV_RAIL[aiRun.result.severity] ?? ""
            }`}
          >
            <p className="num text-5xl font-semibold leading-none tracking-tight">
              {aiRun.result.risk_score.toFixed(2)}
            </p>
            <p
              className={`num mt-2.5 text-xs font-medium uppercase tracking-[0.18em] ${
                SEV_TEXT[aiRun.result.severity]
              }`}
            >
              {aiRun.result.severity} · risk score 0–1
            </p>
          </div>

          <dl className="mt-3.5 space-y-2.5 text-sm">
            <div className="flex gap-3">
              <dt className="label-mono w-28 flex-none pt-0.5">Hazard</dt>
              <dd className="capitalize">{aiRun.result.hazard.replace("_", " ")}</dd>
            </div>
            <div className="flex gap-3">
              <dt className="label-mono w-28 flex-none pt-0.5">Why this matters</dt>
              <dd className="leading-6 text-muted">{aiRun.result.reason}</dd>
            </div>
          </dl>

          {aiRun.result.recommended_action && (
            <div className="mt-3.5 rounded-lg border border-primary/25 bg-primary/[0.06] px-3.5 py-3">
              <p className="label-mono text-primary">Recommended action</p>
              <p className="mt-1 text-sm font-medium leading-6">
                {aiRun.result.recommended_action}
              </p>
            </div>
          )}

          {latestReadingTimestamp && (
            <p className="num mt-auto pt-3.5 text-xs text-faint">
              Last reading {latestReadingTimestamp.toLocaleTimeString()}
            </p>
          )}
        </div>
      ) : !hasPrediction ? (
        <div className="mt-3 flex flex-1 items-center">
          <div
            className={`w-full rounded-lg border px-3.5 py-3 text-sm leading-6 ${
              minutesSinceLastReading !== null &&
              minutesSinceLastReading < RECENT_READING_THRESHOLD_MINUTES
                ? "border-warn/25 bg-warn/[0.06] text-warn"
                : "border-border bg-raised/30 text-muted"
            }`}
          >
            {minutesSinceLastReading !== null &&
            minutesSinceLastReading < RECENT_READING_THRESHOLD_MINUTES
              ? "Risk evaluation unavailable — sensor data remains live."
              : "No prediction yet — waiting for the first evaluation cycle."}
          </div>
        </div>
      ) : (
        <div className="mt-3 flex flex-1 flex-col">
          {/* Dominant score with severity rail */}
          <div
            className={`rounded-lg border border-border border-l-2 bg-raised/40 px-4 py-4 ${
              severity ? SEV_RAIL[severity] : ""
            }`}
          >
            <p className="num text-5xl font-semibold leading-none tracking-tight">
              {riskScore?.toFixed(2) ?? "—"}
            </p>
            <p className={`num mt-2.5 text-xs font-medium uppercase tracking-[0.18em] ${severity ? SEV_TEXT[severity] : "text-muted"}`}>
              {severity ?? "Unrated"} · risk score 0–1
            </p>
          </div>

          <dl className="mt-3.5 space-y-2.5 text-sm">
            <div className="flex gap-3">
              <dt className="label-mono w-28 flex-none pt-0.5">Hazard</dt>
              <dd className="capitalize">{hazard ?? "N/A"}</dd>
            </div>
            <div className="flex gap-3">
              <dt className="label-mono w-28 flex-none pt-0.5">Why this matters</dt>
              <dd className="leading-6 text-muted">{reason ?? "N/A"}</dd>
            </div>
          </dl>

          {recommendedAction && (
            <div className="mt-3.5 rounded-lg border border-primary/25 bg-primary/[0.06] px-3.5 py-3">
              <p className="label-mono text-primary">Recommended action</p>
              <p className="mt-1 text-sm font-medium leading-6">{recommendedAction}</p>
            </div>
          )}

          {latestReadingTimestamp && (
            <p className="num mt-auto pt-3.5 text-xs text-faint">
              Last reading {latestReadingTimestamp.toLocaleTimeString()}
            </p>
          )}
        </div>
      )}

      {/* ML model prediction (real inference service) */}
      {ml && (
        <div className="mt-3.5 rounded-lg border border-border bg-raised/30 p-3.5">
          <div className="flex items-center justify-between gap-3">
            <p className="label-mono">AI prediction · ML model</p>
            <span
              className={`chip ${
                ml.state === "online"
                  ? "border-ok/40 text-ok"
                  : ml.state === "loading"
                    ? "text-muted"
                    : "border-crit/40 text-crit"
              }`}
            >
              ● {ml.state === "online" ? "Model online" : ml.state === "loading" ? "Checking" : "Model offline"}
            </span>
          </div>

          {ml.state === "loading" && (
            <p className="mt-2.5 animate-pulse text-sm text-muted">Scoring latest telemetry…</p>
          )}

          {ml.state === "error" && (
            <p className="mt-2.5 text-sm leading-6 text-warn">
              Prediction service unreachable — showing the local assessment only.
            </p>
          )}

          {ml.state === "online" && (
            <>
              <div className="mt-2.5 flex items-end justify-between gap-3">
                <div>
                  <p className="num text-3xl font-semibold leading-none">
                    {ml.prediction.risk_score.toFixed(2)}
                  </p>
                  <p className="label-mono mt-1.5">
                    P(high-stage event · next {ml.prediction.horizon_hours} h)
                  </p>
                </div>
                <span
                  className={`num text-sm font-semibold uppercase tracking-[0.14em] ${
                    ML_LEVEL_CLASS[ml.prediction.risk_level] ?? "text-muted"
                  }`}
                >
                  {mlLevelLabel(ml.prediction.risk_level)}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 border-t border-border pt-3 text-sm">
                <div className="flex gap-2">
                  <span className="label-mono pt-0.5">Model</span>
                  <span className="min-w-0 truncate">
                    {ml.prediction.model_name}{" "}
                    <span className="text-xs text-faint">{ml.prediction.model_version}</span>
                  </span>
                </div>
                <div className="flex gap-2">
                  <span className="label-mono pt-0.5">Scored at</span>
                  <span className="num">
                    {new Date(ml.prediction.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <div className="flex gap-2">
                  <span className="label-mono pt-0.5">P(no event)</span>
                  <span className="num">
                    {(ml.prediction.probabilities.no_high_stage_event ?? 1 - ml.prediction.risk_score).toFixed(2)}
                  </span>
                </div>
                <div className="flex gap-2">
                  <span className="label-mono pt-0.5">Station known</span>
                  <span>{ml.prediction.station_known ? "yes" : "indicative"}</span>
                </div>
              </div>

              {!ml.prediction.station_known && (
                <p className="mt-2 text-xs text-faint">
                  Station is not in the training registry — the score is an indicative
                  estimate. Confidence is not calibrated; treat the score as a ranked
                  risk indicator.
                </p>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
