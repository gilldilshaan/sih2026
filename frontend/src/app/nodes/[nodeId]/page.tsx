"use client";

import type { Node, SensorReading, Prediction, Alert } from "@/types/api";
import { useSearchParams, useParams } from "next/navigation";
import { useState, useEffect } from "react";
import { Container } from "@/components/ui/layout";
import { SeverityBadge } from "@/components/shared/SeverityBadge";

export default function NodeDetailPage() {
  const params = useParams<{ nodeId: string }>();
  const searchParams = useSearchParams();
  const mockMode = searchParams.get("mock") === "true";
  const nodeId = params?.nodeId || "FLOOD-01";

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
        <p className="label-mono">Node detail</p>
        <h1 className="num mt-1 text-2xl font-semibold tracking-tight">{nodeId}</h1>
        <p className="mt-4 text-sm text-muted">Loading station data…</p>
      </Container>
    );
  }

  const latest = readings[0];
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

  return (
    <Container>
      <a href="/nodes" className="text-sm text-muted transition-colors hover:text-foreground">
        ← All nodes
      </a>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="label-mono">Node detail</p>
          <h1 className="num mt-0.5 text-2xl font-semibold tracking-tight">{node.node_id}</h1>
          <p className="mt-1 text-sm text-muted">{node.name}</p>
        </div>
        <span className="chip">
          <span
            className={`dot ${node.status === "online" ? "dot-ok" : node.status === "offline" ? "dot-crit" : "dot-warn"}`}
            aria-hidden="true"
          />
          {node.status}
        </span>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="panel p-5">
          <p className="label-mono">Station information</p>
          <dl className="mt-4 space-y-2.5 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Type</dt>
              <dd className="capitalize">{node.node_type.replace("_", " ")}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Location</dt>
              <dd className="num">
                {node.latitude.toFixed(4)}° N, {node.longitude.toFixed(4)}° E
              </dd>
            </div>
            {node.battery_level !== null && (
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Battery</dt>
                <dd className="num">{node.battery_level.toFixed(1)}%</dd>
              </div>
            )}
            {node.signal_strength !== null && (
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Signal</dt>
                <dd className="num">{node.signal_strength.toFixed(0)} dBm</dd>
              </div>
            )}
          </dl>
        </section>

        <section className="panel p-5">
          <div className="flex items-center justify-between">
            <p className="label-mono">Latest readings</p>
            {latest && (
              <span className="num text-xs text-faint">
                {new Date(latest.timestamp).toLocaleTimeString()}
              </span>
            )}
          </div>
          {latest ? (
            <dl className="mt-4 space-y-2.5 text-sm">
              {readingRows.map((row) => (
                <div key={row.label} className="flex justify-between gap-3">
                  <dt className="text-muted">{row.label}</dt>
                  <dd className="num">
                    {row.value !== null && row.value !== undefined
                      ? `${row.value} ${row.unit}`
                      : <span className="text-faint">—</span>}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-4 text-sm text-faint">No telemetry received yet.</p>
          )}
        </section>
      </div>

      <section className="panel mt-5 p-5">
        <p className="label-mono">Predictions</p>
        {predictions.length === 0 ? (
          <p className="mt-4 text-sm text-faint">No predictions yet.</p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {predictions.map((pred) => (
              <div key={pred.id} className="rounded-lg border border-border bg-raised/40 px-3.5 py-3">
                <div className="flex items-center gap-2">
                  <SeverityBadge severity={pred.severity} />
                  <span className="text-sm font-medium capitalize">{pred.hazard}</span>
                  <span className="num ml-auto text-sm">{pred.risk_score?.toFixed(2) ?? "—"}</span>
                </div>
                <p className="mt-1.5 text-sm leading-6 text-muted">{pred.reason}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="panel mt-5 p-5">
        <p className="label-mono">Active alerts</p>
        {alerts.length === 0 ? (
          <p className="mt-4 text-sm text-faint">No active alerts.</p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {alerts.map((alert) => (
              <div key={alert.id} className="rounded-lg border border-border bg-raised/40 px-3.5 py-3">
                <div className="flex items-center gap-2">
                  <SeverityBadge severity={alert.severity} />
                  <span className="text-sm font-medium capitalize">{alert.hazard}</span>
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
