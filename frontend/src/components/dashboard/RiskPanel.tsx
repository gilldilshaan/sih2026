import type { Severity, Hazard } from "@/types/api";
import { SeverityBadge } from "@/components/shared/SeverityBadge";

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

export function RiskPanel({
  severity,
  hazard,
  riskScore,
  reason,
  recommendedAction,
  hasPrediction,
  latestReadingTimestamp,
}: {
  severity: Severity | null;
  hazard: Hazard | null;
  riskScore: number | null;
  reason: string | null;
  recommendedAction: string | null;
  hasPrediction: boolean;
  latestReadingTimestamp: Date | null;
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
        {severity && <SeverityBadge severity={severity} />}
      </div>

      {!hasPrediction ? (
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
    </section>
  );
}
