"use client";

import type { SensorReading, Prediction } from "@/types/api";
import { useSearchParams } from "next/navigation";
import { useState, useEffect } from "react";
import { Container } from "@/components/ui/layout";
import { TrendCharts } from "@/components/dashboard/TrendCharts";
import { SeverityBadge } from "@/components/shared/SeverityBadge";

export default function AnalyticsPage() {
  const searchParams = useSearchParams();
  const mockMode = searchParams.get("mock") === "true";

  const [nodes, setNodes] = useState<Array<{ node_id: string; name: string; readings: SensorReading[] }>>([]);
  const [predictions, setPredictions] = useState<Prediction[]>([]);

  useEffect(() => {
    async function fetchData() {
      try {
        const { apiClient } = await import("@/lib/api").then((m) => m);
        const nodesData = await apiClient.nodes.list();

        const nodeReadingsPromises = nodesData.map((node) =>
          apiClient.telemetry.history(node.node_id, { limit: 30 })
        );
        const readingsList = await Promise.all(nodeReadingsPromises);

        const nodeData = nodesData.map((node, i) => ({
          node_id: node.node_id,
          name: node.name,
          readings: readingsList[i],
        }));
        setNodes(nodeData);

        const predictionsData = await apiClient.predictions.latest();
        setPredictions(predictionsData);
      } catch (error) {
        console.error("Failed to fetch analytics data:", error);
      }
    }

    fetchData();
  }, [mockMode]);

  return (
    <Container>
      <p className="label-mono">Trends & history</p>
      <h1 className="mt-0.5 text-2xl font-semibold tracking-tight">Analytics</h1>

      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-2">
        {nodes.slice(0, 3).map((node) => (
          <section key={node.node_id} className="panel p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="num text-sm font-medium">{node.node_id}</p>
                <p className="text-xs text-muted">{node.name}</p>
              </div>
              <span className="chip">water · rainfall · risk</span>
            </div>
            <div className="mt-4">
              <TrendCharts readings={node.readings} predictions={predictions} />
            </div>
          </section>
        ))}
      </div>

      {nodes.length === 0 && (
        <p className="mt-8 text-sm text-faint">Waiting for node history…</p>
      )}

      <section className="panel mt-5 p-5">
        <p className="label-mono">Latest predictions</p>
        {predictions.length === 0 ? (
          <p className="mt-4 text-sm text-faint">No predictions yet.</p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {predictions.map((pred) => (
              <div key={pred.id} className="rounded-lg border border-border bg-raised/40 px-3.5 py-3">
                <div className="flex items-center gap-2">
                  <SeverityBadge severity={pred.severity} />
                  <span className="num text-sm">{pred.node_id}</span>
                  <span className="num ml-auto text-sm font-medium">
                    {pred.risk_score?.toFixed(2) ?? "—"}
                  </span>
                </div>
                <p className="mt-1.5 text-sm leading-6 text-muted">{pred.reason}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </Container>
  );
}
