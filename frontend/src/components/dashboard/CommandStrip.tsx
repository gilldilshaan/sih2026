"use client";

import type { EvaluationRun } from "@/lib/evaluation/LLMEvaluationService";
import type { InferenceStatus } from "@/lib/api/inference";
import { bandLabel, bandToSeverity, BAND_TEXT, BAND_WASH, type RiskBand } from "@/lib/ui/levels";

const BAND_TONE = {
  LOW: "ok",
  MEDIUM: "warn",
  HIGH: "high",
  CRITICAL: "crit",
} as const;

/** Display-only operational guidance ladder, keyed to the model's band.
    When the model is offline, the local assessment's own recommended action
    is shown instead. */
const SOP_ACTION: Record<RiskBand, string> = {
  LOW: "Continue monitoring",
  MEDIUM: "Maintain watch · notify duty officers",
  HIGH: "Prepare response teams · alert downstream",
  CRITICAL: "Activate response playbook · alert district administration",
};

/**
 * CommandStrip — the 10-second operational story.
 *
 * Top row: the current system risk level, taken from the REAL trained-model
 * response when the inference service is reachable, otherwise explicitly
 * labelled as the local edge assessment. Never a preset.
 * Bottom row: the pipeline as a flow — Sensor Network → Edge AI → Risk
 * Prediction → Early Warning → Action — with each stage showing its live
 * state from the running system.
 */

function FlowStage({
  index,
  title,
  state,
  detail,
  tone = "muted",
  live,
}: {
  index: number;
  title: string;
  state: string;
  detail?: string;
  tone?: "ok" | "warn" | "high" | "crit" | "muted" | "primary";
  live?: boolean;
}) {
  const toneClass =
    tone === "ok"
      ? "text-ok"
      : tone === "warn"
        ? "text-warn"
        : tone === "high"
          ? "text-high"
          : tone === "crit"
            ? "text-crit"
            : tone === "primary"
              ? "text-primary"
              : "text-muted";

  return (
    <div className="sg-flow-stage flex min-w-0 flex-1 items-start gap-2.5">
      <span
        className={`mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-md border border-hairline bg-white/[0.04] font-mono text-[10px] font-semibold ${toneClass}`}
      >
        {index}
      </span>
      <div className="min-w-0">
        <p className="label-mono text-[10px]!">{title}</p>
        <p className={`num mt-0.5 flex items-center gap-1.5 truncate text-xs font-medium ${toneClass}`}>
          {live && <span className="sg-live-dot" aria-hidden="true" />}
          {state}
        </p>
        {detail && <p className="truncate text-[11px] leading-4 text-faint">{detail}</p>}
      </div>
    </div>
  );
}

export function CommandStrip({
  ml,
  aiRun,
  onlineNodes,
  totalNodes,
  alertsCount,
  criticalCount,
  recommendedAction,
  scenarioLabel,
  stationLabel,
}: {
  ml?: InferenceStatus | null;
  aiRun?: EvaluationRun | null;
  onlineNodes: number;
  totalNodes: number;
  alertsCount: number;
  criticalCount: number;
  recommendedAction?: string | null;
  scenarioLabel?: string | null;
  stationLabel?: string | null;
}) {
  const mlOnline = ml?.state === "online";
  const mlLoading = ml?.state === "loading";

  // The authoritative level: real model response first, local assessment as
  // the clearly-labelled fallback. Both are computed from live data.
  const level = mlOnline
    ? ml.prediction.risk_level
    : aiRun
      ? aiRun.result.severity
      : null;
  const score = mlOnline
    ? ml.prediction.risk_score
    : aiRun
      ? aiRun.result.risk_score
      : null;
  const band = level ? bandToSeverity(level) : null;
  const source = mlOnline
    ? `Trained ML model · ${ml.prediction.horizon_hours} h horizon`
    : aiRun
      ? "Local edge assessment"
      : "Standby";

  const sensorTone = onlineNodes === totalNodes ? "ok" : "warn";
  const actionText = mlOnline && band
    ? SOP_ACTION[band]
    : recommendedAction ??
      (criticalCount > 0 ? "Respond to critical alerts" : "Continue monitoring");

  return (
    <section className="panel overflow-hidden" aria-label="System status and pipeline flow">
      {/* Status row — the active level must be readable from across the room */}
      <div
        className={`severity-tint flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-hairline px-4 py-3 ${
          band ? BAND_WASH[band] : "bg-white/[0.02]"
        }`}
      >
        <div className="flex items-center gap-3">
          <span
            className={`severity-tint h-8 w-1.5 rounded-full ${band ? BAND_TEXT[band] : "bg-faint"}`}
            style={band ? { backgroundColor: "currentColor" } : undefined}
          />
          <div>
            <p className="label-mono text-[10px]!">System status</p>
            <p
              className={`severity-tint num text-xl font-semibold leading-tight tracking-[0.08em] ${
                band ? BAND_TEXT[band] : "text-muted"
              }`}
            >
              {level ? bandLabel(level) : mlLoading ? "SCORING…" : "STANDBY"}
            </p>
          </div>
        </div>

        <div className="hidden h-9 w-px bg-border sm:block" />

        <div className="min-w-0">
          <p className="num text-sm font-medium text-foreground">
            {score !== null ? `risk ${score.toFixed(2)}` : "awaiting first score"}
          </p>
          <p className="truncate text-[11px] text-muted">
            {source}
            {stationLabel ? ` · ${stationLabel}` : ""}
            {mlOnline ? ` · scored ${new Date(ml.prediction.timestamp).toLocaleTimeString()}` : ""}
          </p>
        </div>

        {scenarioLabel && (
          <span className="ml-auto inline-flex items-center gap-2 rounded-md border border-primary/40 bg-primary/10 px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.12em] text-primary">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-primary" />
            </span>
            Simulation · {scenarioLabel}
          </span>
        )}
      </div>

      {/* Pipeline flow row */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 px-4 py-3 sm:grid-cols-3 lg:flex lg:items-start">
        <FlowStage
          index={1}
          title="Sensor network"
          state={`${onlineNodes}/${totalNodes} nodes online`}
          detail={scenarioLabel ? "Scenario telemetry injected" : "CWC gauges + field IoT"}
          tone={sensorTone}
          live
        />
        <FlowStage
          index={2}
          title="Edge AI"
          state={
            mlOnline
              ? "Inference service ready"
              : mlLoading
                ? "Scoring telemetry…"
                : ml?.state === "error"
                  ? "Service unreachable"
                  : "Checking service…"
          }
          detail="GradientBoosting · 34 causal features"
          tone={mlOnline ? "ok" : ml?.state === "error" ? "crit" : "muted"}
          live={mlOnline}
        />
        <FlowStage
          index={3}
          title="Risk prediction"
          state={level ? `${bandLabel(level)}${score !== null ? ` · ${score.toFixed(2)}` : ""}` : "—"}
          detail={mlOnline ? "P(high stage · 6 h)" : "Rule-based fallback"}
          tone={band ? BAND_TONE[band] : "muted"}
          live={mlOnline}
        />
        <FlowStage
          index={4}
          title="Early warning"
          state={`${alertsCount} active alert${alertsCount === 1 ? "" : "s"}`}
          detail={criticalCount > 0 ? `${criticalCount} critical` : "24 h median lead on events"}
          tone={criticalCount > 0 ? "crit" : alertsCount > 0 ? "warn" : "muted"}
        />
        <FlowStage
          index={5}
          title="Action"
          state={actionText.length > 44 ? `${actionText.slice(0, 44)}…` : actionText}
          detail="District administration playbook"
          tone={criticalCount > 0 ? "crit" : "primary"}
        />
      </div>
    </section>
  );
}
