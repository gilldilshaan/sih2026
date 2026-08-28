"use client";

import type { Alert } from "@/types/api";
import { useSearchParams } from "next/navigation";
import { useState, useEffect } from "react";
import { Container } from "@/components/ui/layout";
import { AlertRail } from "@/components/alerts/AlertRail";

const SEVERITY_FILTERS = ["ALL", "LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
type SeverityFilter = (typeof SEVERITY_FILTERS)[number];

export default function AlertsPage() {
  const searchParams = useSearchParams();
  const mockMode = searchParams.get("mock") === "true";

  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>("ALL");

  const visibleAlerts =
    severityFilter === "ALL"
      ? alerts
      : alerts.filter((a) => a.severity === severityFilter);

  useEffect(() => {
    async function fetchData() {
      try {
        const { apiClient } = await import("@/lib/api").then((m) => m);
        const alertsData = await apiClient.alerts.list({ active: true });
        setAlerts(alertsData);
      } catch (error) {
        console.error("Failed to fetch alerts:", error);
      }
    }

    fetchData();
  }, [mockMode]);

  return (
    <Container>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label-mono">Alert log</p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight">Alerts</h1>
        </div>
        <div className="flex flex-wrap gap-2">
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
        </div>
      </div>

      <div className="mt-5">
        {severityFilter === "ALL" ? (
          <AlertRail alerts={alerts} />
        ) : (
          <section className="panel p-5">
            <div className="flex items-center justify-between">
              <p className="label-mono">{severityFilter} alerts</p>
              <span className="num text-xs text-faint">{visibleAlerts.length}</span>
            </div>
            <div className="mt-4 space-y-2.5">
              {visibleAlerts.length === 0 ? (
                <p className="py-6 text-center text-sm text-faint">
                  No {severityFilter.toLowerCase()} alerts right now.
                </p>
              ) : (
                visibleAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className="rounded-lg border border-border bg-raised/40 px-3.5 py-3"
                  >
                    <p className="text-sm font-medium capitalize">
                      {alert.hazard} <span className="font-normal text-muted">· {alert.node_id}</span>
                    </p>
                    <p className="mt-0.5 text-sm leading-6 text-muted">{alert.message}</p>
                    <p className="num mt-1 text-xs text-faint">
                      {new Date(alert.timestamp).toLocaleTimeString()} · risk{" "}
                      {alert.risk_score?.toFixed(2) ?? "—"}
                    </p>
                  </div>
                ))
              )}
            </div>
          </section>
        )}
      </div>
    </Container>
  );
}
