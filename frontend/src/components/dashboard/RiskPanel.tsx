import type { Severity, Hazard } from "@/types/api";
import { SeverityBadge } from "@/components/shared/SeverityBadge";
import type { EvaluationRun, EvaluationRunStatus } from "@/lib/evaluation/LLMEvaluationService";
import type { InferencePrediction, InferenceStatus } from "@/lib/api/inference";
import { bandLabel, bandToSeverity, bandStyles } from "@/lib/ui/levels";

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

function MlStatusChip({ ml }: { ml: InferenceStatus }) {
  const { state } = ml;
  const cls =
    state === "online"
      ? "border-ok/40 text-ok"
      : state === "loading"
        ? "text-muted"
        : "border-crit/40 text-crit";
  const text = state === "online" ? "Model online" : state === "loading" ? "Scoring" : "Model offline";
  return (
    <span className={`chip ${cls}`} title="ML inference service status">
      ● {text}
    </span>
  );
}

function MlHero({ ml, stationLabel }: { ml: InferenceStatus; stationLabel?: string | null }) {
  if (ml.state === "loading") {
    return (
      <div className="mt-3 rounded-xl border border-hairline bg-white/[0.02] px-4 py-4">
        <div className="flex items-center justify-between">
          <p className="label-mono">ML prediction · trained model</p>
          <MlStatusChip ml={ml} />
        </div>
        <div className="mt-3 animate-pulse space-y-2">
          <div className="h-8 w-24 rounded bg-white/[0.04]" />
          <div className="h-3 w-40 rounded bg-white/[0.04]" />
        </div>
        <p className="mt-2.5 text-sm text-muted">Scoring latest telemetry through the trained model…</p>
      </div>
    );
  }

  if (ml.state === "error") {
    return (
      <div className="mt-3 rounded-xl border border-warn/25 bg-warn/[0.05] px-4 py-3.5">
        <div className="flex items-center justify-between">
          <p className="label-mono">ML prediction · trained model</p>
          <MlStatusChip ml={ml} />
        </div>
        <p className="mt-2 text-sm leading-6 text-warn">
          Prediction service unreachable — the local assessment below stays
          live. No fallback scores are invented.
        </p>
      </div>
    );
  }

  const p = ml.state === "online" ? ml.prediction : null;
  if (!p) return null;
  const band = bandToSeverity(p.risk_level);

  return (
    <div
      className={`severity-tint mt-3 rounded-xl border px-4 py-4 ${bandStyles(p.risk_level)}`}
      data-ml-level={p.risk_level}
    >
      <div className="flex items-center justify-between">
        <p className="label-mono">ML prediction · trained model</p>
        <MlStatusChip ml={ml} />
      </div>

      <div className="mt-3 flex items-end justify-between gap-3">
        <div>
          <p className="num text-5xl font-semibold leading-none tracking-tight">
            {p.risk_score.toFixed(2)}
          </p>
          <p className="label-mono mt-2.5">
            P(high stage · next {p.horizon_hours} h)
          </p>
        </div>
        <p
          className={`num text-xl font-semibold uppercase tracking-[0.14em] ${
            band ? "text-current" : ""
          }`}
        >
          {bandLabel(p.risk_level)}
        </p>
      </div>

      <div className="mt-3.5 grid grid-cols-2 gap-x-6 gap-y-2 border-t border-hairline pt-3 text-sm">
        <div className="flex gap-2">
          <span className="label-mono pt-0.5">Model</span>
          <span className="min-w-0 truncate">
            {p.model_name}{" "}
            <span className="text-xs text-faint">{p.model_version}</span>
          </span>
        </div>
        <div className="flex gap-2">
          <span className="label-mono pt-0.5">Scored at</span>
          <span className="num">{new Date(p.timestamp).toLocaleTimeString()}</span>
        </div>
        <div className="flex gap-2">
          <span className="label-mono pt-0.5">P(no event)</span>
          <span className="num">
            {(p.probabilities.no_high_stage_event ?? 1 - p.risk_score).toFixed(2)}
          </span>
        </div>
        <div className="flex gap-2">
          <span className="label-mono pt-0.5">Station</span>
          <span className="min-w-0 truncate">
            {stationLabel ?? p.station_id}{" "}
            <span className={p.station_known ? "text-xs text-ok" : "text-xs text-warn"}>
              {p.station_known ? "trained" : "indicative"}
            </span>
          </span>
        </div>
      </div>

      {!p.station_known && (
        <p className="mt-2 text-xs leading-5 text-faint">
          Station is not in the training registry — the score is an indicative
          estimate. Confidence is not calibrated; treat the score as a ranked
          risk indicator.
        </p>
      )}
    </div>
  );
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
  stationLabel,
  localScope,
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
  stationLabel?: string | null;
  /** Present when a scenario is active — the local rules keep watching the
      deployed node network while the trained model assesses the gauge. */
  localScope?: string | null;
}) {
  const minutesSinceLastReading =
    latestReadingTimestamp !== null
      ? Math.max(
          0,
          (new Date().getTime() - latestReadingTimestamp.getTime()) / 60000
        )
      : null;

  // The local assessment mirrors the deployed node network's own evaluation
  // (rule thresholds are tuned to that instrument scale); the latest backend
  // prediction list is the fallback.
  const localSeverity: Severity | null = aiRun?.result.severity ?? severity ?? null;
  const localScore = aiRun?.result.risk_score ?? riskScore ?? null;
  const localHazard = aiRun?.result.hazard ?? hazard ?? null;
  const localReason = aiRun?.result.reason ?? reason ?? null;
  const localAction = aiRun?.result.recommended_action ?? recommendedAction ?? null;
  const hasLocal = hasPrediction || !!aiRun;
  // The badge reflects the authoritative verdict: the trained model when it
  // is online, the local evaluation otherwise.
  const mlBandSeverity = ml?.state === "online" ? bandToSeverity(ml.prediction.risk_level) : null;
  const badgeSeverity: Severity | null =
    mlBandSeverity ?? (localSeverity as Severity | null);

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
          {badgeSeverity && <SeverityBadge severity={badgeSeverity} />}
        </div>
      </div>

      {/* Hero: the REAL trained-model response (when the service is reachable) */}
      {ml && <MlHero ml={ml} stationLabel={stationLabel} />}

      {/* Secondary: local edge assessment — offline resilience layer */}
      <div className="mt-3 flex flex-1 flex-col">
        <div className="flex items-center justify-between">
          <p className="label-mono">Local edge assessment</p>
          <span className="text-[10px] uppercase tracking-[0.14em] text-faint">
            {localScope ?? "offline resilience"}
          </span>
        </div>
        {localScope && (
          <p className="mt-1 text-[11px] leading-4 text-faint">
            Rule thresholds are tuned to this node's deployment scale — the
            trained model above is the authoritative gauge assessment.
          </p>
        )}

        {!hasLocal ? (
          <div
            className={`mt-2 w-full rounded-xl border px-3.5 py-3 text-sm leading-6 ${
              minutesSinceLastReading !== null &&
              minutesSinceLastReading < RECENT_READING_THRESHOLD_MINUTES
                ? "border-warn/25 bg-warn/[0.06] text-warn"
                : "border-hairline bg-white/[0.02] text-muted"
            }`}
          >
            {minutesSinceLastReading !== null &&
            minutesSinceLastReading < RECENT_READING_THRESHOLD_MINUTES
              ? "Risk evaluation unavailable — sensor data remains live."
              : "No prediction yet — waiting for the first evaluation cycle."}
          </div>
        ) : (
          <>
            <div
              className={`mt-2 rounded-xl border border-hairline border-l-2 bg-white/[0.02] px-3.5 py-3 ${
                localSeverity ? SEV_RAIL[localSeverity] : ""
              }`}
            >
              <div className="flex items-baseline justify-between gap-3">
                <p className="num text-3xl font-semibold leading-none tracking-tight">
                  {localScore?.toFixed(2) ?? "—"}
                </p>
                <p
                  className={`num text-[11px] font-medium uppercase tracking-[0.16em] ${
                    localSeverity ? SEV_TEXT[localSeverity] : "text-muted"
                  }`}
                >
                  {localSeverity ?? "Unrated"}
                </p>
              </div>
              {localHazard && (
                <p className="mt-1.5 text-xs capitalize text-muted">
                  hazard · {String(localHazard).replace("_", " ")}
                </p>
              )}
            </div>

            {localReason && (
              <p className="mt-2.5 text-sm leading-6 text-muted">{localReason}</p>
            )}

            {localAction && (
              <div className="mt-3 rounded-xl border border-primary/25 bg-primary/[0.06] px-3.5 py-3">
                <p className="label-mono text-primary">Recommended action</p>
                <p className="mt-1 text-sm font-medium leading-6">{localAction}</p>
              </div>
            )}
          </>
        )}

        {latestReadingTimestamp && (
          <p className="num mt-auto pt-3.5 text-xs text-faint">
            Last reading {latestReadingTimestamp.toLocaleTimeString()}
          </p>
        )}
      </div>
    </section>
  );
}
