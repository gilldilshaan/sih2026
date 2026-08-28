"use client";

import type { Alert, Node, Prediction, SensorReading, Severity } from "@/types/api";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, useEffect } from "react";
import { Container } from "@/components/ui/layout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Stat, StatRow, StatDivider } from "@/components/shared/Stat";
import { SeverityBadge } from "@/components/shared/SeverityBadge";
import { EmptyState } from "@/components/shared/EmptyState";

const SEVERITY_FILTERS = ["ALL", "LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
type SeverityFilter = (typeof SEVERITY_FILTERS)[number];
type StateFilter = "ACTIVE" | "ACKNOWLEDGED" | "ALL";

const RAIL_CLASS: Record<string, string> = {
  LOW: "border-l-ok",
  MEDIUM: "border-l-warn",
  HIGH: "border-l-high",
  CRITICAL: "border-l-crit",
};

const SEV_ORDER: Record<string, number> = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

/** Fields most relevant to each hazard, drawn from the node's latest reading. */
const HAZARD_FIELDS: Record<string, { field: keyof SensorReading; label: string; unit: string }[]> = {
  fire: [
    { field: "smoke_level", label: "Smoke", unit: "ppm" },
    { field: "temperature", label: "Temperature", unit: "°C" },
  ],
  flood: [
    { field: "water_level", label: "Water level", unit: "cm" },
    { field: "rainfall", label: "Rainfall", unit: "mm/h" },
  ],
  smoke: [
    { field: "smoke_level", label: "Smoke", unit: "ppm" },
    { field: "temperature", label: "Temperature", unit: "°C" },
  ],
  air_quality: [{ field: "air_quality", label: "Air quality", unit: "AQI" }],
  pollution: [{ field: "air_quality", label: "Air quality", unit: "AQI" }],
};

function AlertsContent() {
  const searchParams = useSearchParams();
  const mockMode = searchParams.get("mock") === "true";

  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [nodes, setNodes] = useState<Node[]>([]);
  const [latestReadings, setLatestReadings] = useState<Record<string, SensorReading>>({});
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>("ALL");
  const [stateFilter, setStateFilter] = useState<StateFilter>("ALL");
  const [acknowledgedIds, setAcknowledgedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    async function fetchData() {
      try {
        const { apiClient } = await import("@/lib/api").then((m) => m);
        const [alertsData, nodesData, readingsData, predictionsData] = await Promise.all([
          apiClient.alerts.list({ active: true }),
          apiClient.nodes.list(),
          apiClient.telemetry.latest(),
          apiClient.predictions.latest(),
        ]);
        setAlerts(alertsData);
        setNodes(nodesData);
        setPredictions(predictionsData);
        const byNode: Record<string, SensorReading> = {};
        readingsData.forEach((r) => {
          byNode[r.node_id] = r;
        });
        setLatestReadings(byNode);
      } catch (error) {
        console.error("Failed to fetch alerts:", error);
      }
    }

    fetchData();
  }, [mockMode]);

  const nodeById = new Map(nodes.map((n) => [n.node_id, n]));
  const predictionByNode = new Map(predictions.map((p) => [p.node_id, p]));

  const activeCount = alerts.filter((a) => !a.acknowledged && !acknowledgedIds.has(a.id)).length;
  const criticalCount = alerts.filter((a) => a.severity === "CRITICAL").length;
  const warningCount = alerts.filter((a) => a.severity === "HIGH").length;
  const acknowledgedCount = alerts.length - activeCount;

  const visibleAlerts = alerts
    .filter((a) => severityFilter === "ALL" || a.severity === severityFilter)
    .filter((a) => {
      const isAck = a.acknowledged || acknowledgedIds.has(a.id);
      if (stateFilter === "ACTIVE") return !isAck;
      if (stateFilter === "ACKNOWLEDGED") return isAck;
      return true;
    })
    .sort((a, b) => (SEV_ORDER[a.severity] ?? 9) - (SEV_ORDER[b.severity] ?? 9));

  const handleAcknowledge = async (alertId: string) => {
    try {
      const { apiClient } = await import("@/lib/api");
      await apiClient.alerts.acknowledge(alertId);
      setAcknowledgedIds((prev) => new Set(prev).add(alertId));
    } catch (error) {
      console.error("Failed to acknowledge alert:", error);
    }
  };

  return (
    <Container>
      <PageHeader
        label="Alert log"
        title="Alerts"
        subtitle="Environmental incidents requiring attention"
      />

      <StatRow>
        <Stat label="Active" value={String(activeCount).padStart(2, "0")} />
        <StatDivider />
        <Stat label="Critical" value={String(criticalCount).padStart(2, "0")} tone={criticalCount > 0 ? "crit" : undefined} />
        <StatDivider />
        <Stat label="Warning" value={String(warningCount).padStart(2, "0")} tone={warningCount > 0 ? "warn" : undefined} />
        <StatDivider />
        <Stat label="Acknowledged" value={String(acknowledgedCount).padStart(2, "0")} tone="ok" />
      </StatRow>

      {/* Filter bar */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {SEVERITY_FILTERS.map((severity) => (
          <button
            key={severity}
            onClick={() => setSeverityFilter(severity)}
            className={`num rounded-lg border px-3 py-1.5 text-xs uppercase tracking-wider transition-all duration-200 active:scale-[0.98] ${
              severityFilter === severity
                ? "border-primary/50 bg-primary/10 font-medium text-primary"
                : "border-border text-muted hover:border-[#2c3648] hover:bg-raised hover:text-foreground"
            }`}
          >
            {severity}
          </button>
        ))}
        <div className="mx-1 hidden h-5 w-px bg-border sm:block" />
        {(["ACTIVE", "ACKNOWLEDGED", "ALL"] as StateFilter[]).map((state) => (
          <button
            key={state}
            onClick={() => setStateFilter(state)}
            className={`num rounded-lg border px-3 py-1.5 text-xs uppercase tracking-wider transition-all duration-200 active:scale-[0.98] ${
              stateFilter === state
                ? "border-border bg-raised font-medium text-foreground"
                : "border-border text-muted hover:border-[#2c3648] hover:bg-raised hover:text-foreground"
            }`}
          >
            {state}
          </button>
        ))}
      </div>

      {/* Alert list */}
      <div className="mt-4 space-y-3">
        {visibleAlerts.length === 0 ? (
          <div className="panel">
            <EmptyState
              title="No alerts match this view"
              description="New incidents will appear here the moment a node crosses a threshold."
            />
          </div>
        ) : (
          visibleAlerts.map((alert) => {
            const isAck = alert.acknowledged || acknowledgedIds.has(alert.id);
            const node = nodeById.get(alert.node_id);
            const reading = latestReadings[alert.node_id];
            const prediction = predictionByNode.get(alert.node_id);
            const fields = HAZARD_FIELDS[alert.hazard] ?? [];

            return (
              <article
                key={alert.id}
                className={`rounded-r-lg border-l-2 px-4 py-3.5 transition-colors duration-200 ${
                  RAIL_CLASS[alert.severity] ?? "border-l-border"
                } ${
                  alert.severity === "CRITICAL" && !isAck
                    ? "bg-crit/[0.05] hover:bg-crit/[0.08]"
                    : "panel hover:bg-raised/60"
                }`}
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <SeverityBadge severity={alert.severity} />
                  <span className="num text-xs font-medium uppercase tracking-[0.14em]">
                    {alert.hazard.replace("_", " ")}
                  </span>
                  <span className="text-xs text-muted">
                    {alert.node_id}
                    {node ? ` · ${node.name}` : ""}
                  </span>
                  <span className="num ml-auto text-xs text-faint">
                    {new Date(alert.timestamp).toLocaleTimeString()}
                  </span>
                </div>

                <p className="mt-2 text-sm leading-6">{alert.message}</p>

                {/* Operational metadata */}
                <div className="mt-3 flex flex-wrap gap-x-8 gap-y-2 border-t border-border pt-3">
                  {fields.map(({ field, label, unit }) => {
                    const raw = reading ? reading[field] : null;
                    const hasValue = raw !== null && raw !== undefined;
                    return (
                      <div key={String(field)}>
                        <p className="label-mono">{label}</p>
                        <p className="num mt-0.5 text-sm">
                          {hasValue ? `${raw} ${unit}` : <span className="text-faint">N/A</span>}
                        </p>
                      </div>
                    );
                  })}
                  <div>
                    <p className="label-mono">Risk</p>
                    <p className="num mt-0.5 text-sm">{alert.risk_score?.toFixed(2) ?? "—"}</p>
                  </div>
                  <div>
                    <p className="label-mono">Status</p>
                    <p className={`num mt-0.5 text-sm uppercase tracking-wider ${isAck ? "text-ok" : ""}`}>
                      {isAck ? "Acknowledged" : "Active"}
                    </p>
                  </div>
                </div>

                {/* Recommended response from the node's latest prediction */}
                {prediction?.recommended_action && (
                  <div className="mt-3 rounded-lg border border-primary/25 bg-primary/[0.06] px-3.5 py-2.5">
                    <p className="label-mono text-primary">Recommended response</p>
                    <p className="mt-0.5 text-sm leading-6">{prediction.recommended_action}</p>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <a
                    href={`/nodes/${alert.node_id}`}
                    className="rounded-md border border-border px-2.5 py-1 text-xs font-medium text-muted transition-colors duration-200 hover:border-[#2c3648] hover:bg-raised hover:text-foreground"
                  >
                    View node
                  </a>
                  {!isAck && (
                    <button
                      onClick={() => handleAcknowledge(alert.id)}
                      className="rounded-md border border-border px-2.5 py-1 text-xs font-medium text-primary transition-colors duration-200 hover:border-primary/40 hover:bg-primary/10 active:scale-[0.98]"
                      aria-label={`Acknowledge ${alert.severity} ${alert.hazard} alert`}
                    >
                      Acknowledge
                    </button>
                  )}
                  {isAck && <span className="text-xs text-ok">✓ Acknowledged</span>}
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Latest activity — derived from alert timestamps */}
      {alerts.length > 0 && (
        <section className="panel mt-4 p-4">
          <p className="label-mono">Latest activity</p>
          <div className="mt-3 space-y-2">
            {[...alerts]
              .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
              .slice(0, 6)
              .map((alert) => (
                <div key={`activity-${alert.id}`} className="flex items-baseline gap-3 text-sm">
                  <span className="num flex-none text-xs text-faint">
                    {new Date(alert.timestamp).toLocaleTimeString()}
                  </span>
                  <span className="num flex-none text-xs">{alert.node_id}</span>
                  <span className="min-w-0 truncate text-muted">{alert.message}</span>
                </div>
              ))}
          </div>
        </section>
      )}
    </Container>
  );
}

export default function AlertsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-7xl px-4 py-10 text-sm text-muted">
          Loading alerts…
        </div>
      }
    >
      <AlertsContent />
    </Suspense>
  );
}
