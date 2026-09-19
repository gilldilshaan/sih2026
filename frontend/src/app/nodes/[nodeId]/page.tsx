"use client";

import type { Node, SensorReading, Prediction, Alert } from "@/types/api";
import { useSearchParams, useParams } from "next/navigation";
import { Suspense, useState, useEffect } from "react";
import { Container } from "@/components/ui/layout";
import { SeverityBadge } from "@/components/shared/SeverityBadge";
import { TrendCharts } from "@/components/dashboard/TrendCharts";

function NodeDetailContent() {
  const params = useParams<{ nodeId: string }>();
  const searchParams = useSearchParams();
  const mockMode = searchParams.get("mock") === "true";
  const nodeId = params?.nodeId || "JH-FLD-001";

  const [node, setNode] = useState<Node | null>(null);
  const [readings, setReadings] = useState<SensorReading[]>([]);
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);

  useEffect(() => {
    async function fetchData() {
      try {
        const { apiClient } = await import("@/lib/api").then((m) => m);
        const nodeData = await apiClient.nodes.get(nodeId);
        setNode(nodeData);

        const telemetryData = await apiClient.telemetry.history(nodeId, { limit: 50 });
        setReadings(telemetryData);

        const predictionsData = await apiClient.predictions.history(nodeId);
        setPredictions(predictionsData);

        const alertsData = await apiClient.alerts.list({ node_id: nodeId, active: true });
        setAlerts(alertsData);
      } catch (error) {
        console.error(`Failed to fetch node ${nodeId} data:`, error);
      }
    }

    fetchData();
  }, [nodeId, mockMode]);

  if (!node) {
    return (
      <Container>
        <div className="eyebrow">
          <span className="dot dot-warn" />
          NODE TELEMETRY · LIVE
        </div>
        <h1 className="num text-2xl font-semibold tracking-tight">{nodeId}</h1>
        <p className="mt-4 text-sm text-muted">Loading station data…</p>
      </Container>
    );
  }

  const latest = readings[0];
  const currentPrediction = predictions[0];
  const readingRows: { label: string; value: number | null; unit: string }[] = latest
    ? [
        { label: "Water level", value: latest.water_level, unit: "cm" },
        { label: "Rainfall", value: latest.rainfall, unit: "mm/h" },
        { label: "Temperature", value: latest.temperature, unit: "°C" },
        { label: "Humidity", value: latest.humidity, unit: "%" },
        { label: "Smoke level", value: latest.smoke_level, unit: "ppm" },
        { label: "Air quality", value: latest.air_quality, unit: "AQI" },
        { label: "Soil moisture", value: latest.soil_moisture, unit: "%" },
      ]
    : [];
  const recentReadings = readings.slice(0, 5);

  return (
    <Container className="space-y-5">
      <div>
        <div className="eyebrow">
          <span className={`dot ${node.status === "online" ? "dot-ok" : node.status === "offline" ? "dot-crit" : "dot-warn"}`} />
          NODE TELEMETRY · LIVE
        </div>
        <a href="/nodes" className="label-mono text-muted transition-colors hover:text-foreground">
          ← All nodes
        </a>
      </div>

      {/* Station header */}
      <div className="panel flex flex-wrap items-end justify-between gap-3 px-5 py-4">
        <div>
          <p className="label-mono">Field station</p>
          <h1 className="num mt-0.5 text-2xl font-semibold tracking-tight">{node.node_id}</h1>
          <p className="mt-1 text-sm text-muted">{node.name}</p>
        </div>
        <span className="chip">
          <span
            className={`dot ${
              node.status === "online" ? "dot-ok" : node.status === "offline" ? "dot-crit" : "dot-warn"
            }`}
            aria-hidden="true"
          />
          {node.status}
        </span>
      </div>

      {/* Station metadata */}
      <div className="panel mt-4 flex flex-wrap gap-x-10 gap-y-3 px-5 py-3">
        <div>
          <p className="label-mono">Coordinates</p>
          <p className="num mt-0.5 text-sm">
            {node.latitude.toFixed(4)}° N, {node.longitude.toFixed(4)}° E
          </p>
        </div>
        <div>
          <p className="label-mono">Last sync</p>
          <p className="num mt-0.5 text-sm">
            {latest ? new Date(latest.timestamp).toLocaleTimeString() : "Awaiting telemetry"}
          </p>
        </div>
        <div>
          <p className="label-mono">Risk status</p>
          <p className="num mt-0.5 text-sm">
            {currentPrediction ? (
              <>
                {currentPrediction.risk_score.toFixed(2)}{" "}
                <span className="text-xs uppercase tracking-wider text-muted">
                  {currentPrediction.severity}
                </span>
              </>
            ) : (
              <span className="text-faint">No evaluation</span>
            )}
          </p>
        </div>
        {node.battery_level !== null && (
          <div>
            <p className="label-mono">Battery</p>
            <p className="num mt-0.5 text-sm">{node.battery_level.toFixed(1)}%</p>
          </div>
        )}
        {node.signal_strength !== null && (
          <div>
            <p className="label-mono">Signal</p>
            <p className="num mt-0.5 text-sm">{node.signal_strength.toFixed(0)} dBm</p>
          </div>
        )}
      </div>

      {/* Latest readings */}
      <section className="panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="label-mono">Latest readings</p>
          {latest && (
            <span className="chip">{new Date(latest.timestamp).toLocaleTimeString()}</span>
          )}
        </div>
        {latest ? (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
            {readingRows.map((row) => (
              <div key={row.label} className="rounded-xl border border-hairline bg-white/[0.02] px-3.5 py-3">
                <p className="label-mono">{row.label}</p>
                <p className="num mt-1.5 text-lg font-medium">
                  {row.value !== null && row.value !== undefined ? (
                    <>
                      {row.value}
                      <span className="ml-1 text-xs font-normal text-muted">{row.unit}</span>
                    </>
                  ) : (
                    <span className="text-faint">N/A</span>
                  )}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-sm text-faint">
            No telemetry received from this station yet.
          </p>
        )}
      </section>

      {/* Trends */}
      <section className="panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="label-mono">Recent trends</p>
          <span className="chip">{readings.length} samples</span>
        </div>
        <div className="mt-4">
          {readings.length === 0 ? (
            <p className="py-6 text-sm text-faint">
              No historical data available — awaiting additional telemetry samples.
            </p>
          ) : (
            <TrendCharts readings={readings} predictions={predictions} />
          )}
        </div>
      </section>

      {/* Current evaluation */}
      <section className="panel p-5">
        <p className="label-mono">Current evaluation</p>
        {predictions.length === 0 ? (
          <p className="mt-3 text-sm text-faint">No predictions recorded for this station.</p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {predictions.map((pred) => (
              <div key={pred.id} className="rounded-2xl border border-hairline bg-white/[0.02] px-4 py-3.5 shadow-panel">
                <div className="flex flex-wrap items-center gap-2.5">
                  <SeverityBadge severity={pred.severity} />
                  <span className="num text-xs font-medium uppercase tracking-[0.14em]">
                    {pred.hazard.replace("_", " ")}
                  </span>
                  <span className="num ml-auto text-sm">{pred.risk_score?.toFixed(2) ?? "—"}</span>
                </div>
                <p className="mt-1.5 text-sm leading-6 text-muted">{pred.reason}</p>
                {pred.recommended_action && (
                  <div className="mt-2.5 rounded-xl border border-primary/25 bg-primary/[0.06] px-3.5 py-2.5">
                    <p className="label-mono text-primary">Recommended action</p>
                    <p className="mt-0.5 text-sm leading-6">{pred.recommended_action}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Alert history */}
      <section className="panel p-5">
        <p className="label-mono">Alert history</p>
        {alerts.length === 0 ? (
          <p className="mt-3 text-sm text-faint">No active alerts for this station.</p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {alerts.map((alert) => (
              <div key={alert.id} className="rounded-2xl border border-hairline bg-white/[0.02] px-4 py-3.5 shadow-panel">
                <div className="flex flex-wrap items-center gap-2.5">
                  <SeverityBadge severity={alert.severity} />
                  <span className="num text-xs font-medium uppercase tracking-[0.14em]">
                    {alert.hazard.replace("_", " ")}
                  </span>
                  <span className="num ml-auto text-xs text-faint">
                    {new Date(alert.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <p className="mt-1.5 text-sm leading-6 text-muted">{alert.message}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </Container>
  );
}

export default function NodeDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-7xl px-4 py-10 text-sm text-muted">
          Loading station…
        </div>
      }
    >
      <NodeDetailContent />
    </Suspense>
  );
}
