"use client";

import type { Node, Prediction, SensorReading } from "@/types/api";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, useEffect } from "react";
import { Container } from "@/components/ui/layout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Stat, StatRow, StatDivider } from "@/components/shared/Stat";

type NodeFilter = "all" | "online" | "offline";

const STATUS_DOTS: Record<string, string> = {
  online: "dot-ok",
  offline: "dot-crit",
  degraded: "dot-warn",
};

/** Which telemetry channels matter most for each station type. */
const TYPE_FIELDS: Record<string, { field: keyof SensorReading; label: string; unit: string }[]> = {
  flood: [
    { field: "water_level", label: "Stage (gauge zero)", unit: "m" },
    { field: "rainfall", label: "Rainfall", unit: "mm/h" },
  ],
  fire: [
    { field: "smoke_level", label: "Smoke", unit: "ppm" },
    { field: "temperature", label: "Temperature", unit: "°C" },
  ],
  air_quality: [
    { field: "air_quality", label: "Air quality", unit: "AQI" },
    { field: "humidity", label: "Humidity", unit: "%" },
  ],
  industrial: [
    { field: "smoke_level", label: "Gas / smoke index", unit: "ppm" },
    { field: "temperature", label: "Temperature", unit: "°C" },
  ],
  landslide: [
    { field: "soil_moisture", label: "Soil moisture", unit: "%" },
    { field: "rainfall", label: "Rainfall", unit: "mm/h" },
  ],
};

const SEV_LABEL: Record<string, string> = {
  LOW: "Normal",
  MEDIUM: "Watch",
  HIGH: "Warning",
  CRITICAL: "Critical",
};

const SEV_CLASS: Record<string, string> = {
  LOW: "text-ok",
  MEDIUM: "text-warn",
  HIGH: "text-high",
  CRITICAL: "text-crit",
};

function NodesContent() {
  const searchParams = useSearchParams();
  const mockMode = searchParams.get("mock") === "true";

  const [nodes, setNodes] = useState<Node[]>([]);
  const [latestReadings, setLatestReadings] = useState<Record<string, SensorReading>>({});
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [filter, setFilter] = useState<NodeFilter>("all");

  useEffect(() => {
    async function fetchData() {
      try {
        const { apiClient } = await import("@/lib/api").then((m) => m);
        const [nodesData, readingsData, predictionsData] = await Promise.all([
          apiClient.nodes.list(),
          apiClient.telemetry.latest(),
          apiClient.predictions.latest(),
        ]);
        setNodes(nodesData);
        setPredictions(predictionsData);
        const byNode: Record<string, SensorReading> = {};
        readingsData.forEach((r) => {
          byNode[r.node_id] = r;
        });
        setLatestReadings(byNode);
      } catch (error) {
        console.error("Failed to fetch nodes:", error);
      }
    }

    fetchData();
  }, [mockMode]);

  const predictionByNode = new Map(predictions.map((p) => [p.node_id, p]));
  const filteredNodes = nodes.filter((n) =>
    filter === "all" ? true : n.status === filter
  );

  const onlineCount = nodes.filter((n) => n.status === "online").length;
  const offlineCount = nodes.length - onlineCount;
  const atRiskCount = predictions.filter(
    (p) => p.severity === "HIGH" || p.severity === "CRITICAL"
  ).length;

  const filters: { key: NodeFilter; label: string }[] = [
    { key: "all", label: `All nodes (${nodes.length})` },
    { key: "online", label: `Online (${onlineCount})` },
    { key: "offline", label: `Offline (${offlineCount})` },
  ];

  return (
    <Container className="space-y-5">
      <div>
        <div className="eyebrow">
          <span className="dot dot-ok" />
          FIELD NODES · LIVE REGISTRY
        </div>
        <PageHeader
          label="Field stations"
          title="Nodes"
          subtitle="Node network and environmental sensing infrastructure"
        />
      </div>

      <StatRow>
        <Stat label="Total nodes" value={String(nodes.length).padStart(2, "0")} />
        <StatDivider />
        <Stat label="Online" value={String(onlineCount).padStart(2, "0")} tone={onlineCount > 0 ? "ok" : undefined} />
        <StatDivider />
        <Stat label="Offline" value={String(offlineCount).padStart(2, "0")} tone={offlineCount > 0 ? "crit" : undefined} />
        <StatDivider />
        <Stat label="At risk" value={String(atRiskCount).padStart(2, "0")} tone={atRiskCount > 0 ? "warn" : undefined} />
      </StatRow>

      <div className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`btn btn-ghost ${
              filter === f.key
                ? "border-primary/50 bg-primary/10 text-primary"
                : ""
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {filteredNodes.map((node) => {
          const reading = latestReadings[node.node_id];
          const prediction = predictionByNode.get(node.node_id);
          const severity = prediction?.severity;
          const fields = TYPE_FIELDS[node.node_type] ?? TYPE_FIELDS.flood;

          return (
            <a
              key={node.id}
              href={`/nodes/${node.node_id}`}
              className="group block rounded-2xl border border-hairline bg-white/[0.02] p-4 shadow-panel transition-all duration-200 hover:-translate-y-px hover:border-hairline-strong hover:shadow-[var(--shadow-panel-hover)]"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="num text-sm font-medium">{node.node_id}</span>
                <span className="chip">
                  <span
                    className={`dot ${STATUS_DOTS[node.status] ?? "dot-off"}`}
                    aria-hidden="true"
                  />
                  {node.status}
                </span>
              </div>
              <p className="mt-1 text-sm text-muted">{node.name}</p>

              <div className="mt-3 border-t border-hairline pt-3">
                <p className="label-mono">Location</p>
                <p className="num mt-0.5 text-xs text-muted">
                  {node.latitude.toFixed(4)}° N, {node.longitude.toFixed(4)}° E
                </p>
              </div>

              <div className="mt-3 border-t border-hairline pt-3">
                <p className="label-mono">Last seen</p>
                <p className="num mt-0.5 text-xs text-muted">
                  {reading ? new Date(reading.timestamp).toLocaleTimeString() : "Awaiting telemetry"}
                </p>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3 border-t border-hairline pt-3">
                {fields.map(({ field, label, unit }) => {
                  const raw = reading ? reading[field] : null;
                  const hasValue = raw !== null && raw !== undefined;
                  return (
                    <div key={String(field)}>
                      <p className="label-mono">{label}</p>
                      <p className="num mt-0.5 text-sm">
                        {hasValue ? (
                          <>
                            {raw}
                            <span className="ml-1 text-xs text-muted">{unit}</span>
                          </>
                        ) : (
                          <span className="text-faint">N/A</span>
                        )}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-hairline pt-3">
                <div>
                  <p className="label-mono">Risk</p>
                  <p className="num mt-0.5 text-sm">
                    {prediction ? (
                      prediction.risk_score.toFixed(2)
                    ) : (
                      <span className="text-faint">No evaluation</span>
                    )}
                  </p>
                </div>
                {severity && (
                  <span className={`num text-xs font-medium uppercase tracking-wider ${SEV_CLASS[severity]}`}>
                    {SEV_LABEL[severity] ?? severity}
                  </span>
                )}
              </div>
            </a>
          );
        })}
      </div>

      {filteredNodes.length === 0 && (
        <div className="panel px-4 py-8 text-center">
          <p className="text-sm text-muted">No nodes match this filter.</p>
        </div>
      )}
    </Container>
  );
}

export default function NodesPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-7xl px-4 py-10 text-sm text-muted">
          Loading nodes…
        </div>
      }
    >
      <NodesContent />
    </Suspense>
  );
}
