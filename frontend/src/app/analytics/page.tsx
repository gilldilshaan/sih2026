"use client";

import type { Node, Prediction, SensorReading, Severity } from "@/types/api";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, useEffect } from "react";
import { Container } from "@/components/ui/layout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Stat, StatRow, StatDivider } from "@/components/shared/Stat";
import {
  CartesianGrid,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const AXIS = {
  stroke: "#232c3d",
  tick: { fill: "#8b95a7", fontSize: 10 },
  tickLine: false,
};

const TOOLTIP_STYLE = {
  backgroundColor: "#0f141d",
  border: "1px solid #1d2532",
  borderRadius: 8,
  fontSize: 12,
  color: "#e8ebf1",
};

const SEV_COLOR: Record<Severity, string> = {
  LOW: "#3ddc97",
  MEDIUM: "#fbbf24",
  HIGH: "#fb923c",
  CRITICAL: "#f87171",
};

const SEV_CLASS: Record<string, string> = {
  LOW: "text-ok",
  MEDIUM: "text-warn",
  HIGH: "text-high",
  CRITICAL: "text-crit",
};

const RANGES = [
  { key: 1, label: "1H" },
  { key: 6, label: "6H" },
  { key: 24, label: "24H" },
] as const;

type NodeBundle = {
  node: Node;
  readings: SensorReading[];
};

/** First → last change over a reading series, or null when insufficient. */
function changePct(values: number[]): number | null {
  if (values.length < 2 || values[0] === 0) return null;
  return ((values[values.length - 1] - values[0]) / Math.abs(values[0])) * 100;
}

function AnalyticsContent() {
  const searchParams = useSearchParams();
  const mockMode = searchParams.get("mock") === "true";

  const [bundles, setBundles] = useState<NodeBundle[]>([]);
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [rangeHours, setRangeHours] = useState<number>(24);
  const [selectedNode, setSelectedNode] = useState<string>("ALL");

  useEffect(() => {
    async function fetchData() {
      try {
        const { apiClient } = await import("@/lib/api").then((m) => m);
        const nodesData = await apiClient.nodes.list();
        const predictionsData = await apiClient.predictions.latest();
        setPredictions(predictionsData);

        const bundlesData: NodeBundle[] = [];
        for (const node of nodesData) {
          const readings = await apiClient.telemetry.history(node.node_id, { limit: 30 });
          bundlesData.push({ node, readings });
        }
        setBundles(bundlesData);
      } catch (error) {
        console.error("Failed to fetch analytics data:", error);
      }
    }

    fetchData();
  }, [mockMode]);

  const predictionByNode = new Map(predictions.map((p) => [p.node_id, p]));
  const riskValues = predictions.map((p) => p.risk_score).filter((v) => typeof v === "number");
  const avgRisk =
    riskValues.length > 0
      ? riskValues.reduce((sum, v) => sum + v, 0) / riskValues.length
      : null;
  const peakRisk = riskValues.length > 0 ? Math.max(...riskValues) : null;
  const elevated = predictions.filter(
    (p) => p.severity === "HIGH" || p.severity === "CRITICAL"
  ).length;

  const visibleBundles =
    selectedNode === "ALL"
      ? bundles
      : bundles.filter((b) => b.node.node_id === selectedNode);

  function withinRange(readings: SensorReading[]): SensorReading[] {
    const cutoff = Date.now() - rangeHours * 3600_000;
    return readings.filter((r) => new Date(r.timestamp).getTime() >= cutoff);
  }

  return (
    <Container>
      <PageHeader
        label="Trends & history"
        title="Analytics"
        subtitle="Environmental telemetry and risk evolution"
      />

      <StatRow>
        <Stat label="Active nodes" value={String(bundles.length).padStart(2, "0")} />
        <StatDivider />
        <Stat
          label="Elevated risks"
          value={String(elevated).padStart(2, "0")}
          tone={elevated > 0 ? "warn" : "ok"}
        />
        <StatDivider />
        <Stat label="Avg risk" value={avgRisk !== null ? avgRisk.toFixed(2) : "—"} />
        <StatDivider />
        <Stat
          label="Peak risk"
          value={peakRisk !== null ? peakRisk.toFixed(2) : "—"}
          tone={peakRisk !== null && peakRisk >= 0.9 ? "crit" : undefined}
        />
      </StatRow>

      {/* Range + node filters */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {RANGES.map((range) => (
          <button
            key={range.key}
            onClick={() => setRangeHours(range.key)}
            className={`num rounded-lg border px-3 py-1.5 text-xs uppercase tracking-wider transition-all duration-200 active:scale-[0.98] ${
              rangeHours === range.key
                ? "border-primary/50 bg-primary/10 font-medium text-primary"
                : "border-border text-muted hover:border-[#2c3648] hover:bg-raised hover:text-foreground"
            }`}
          >
            {range.label}
          </button>
        ))}
        <div className="mx-1 hidden h-5 w-px bg-border sm:block" />
        <button
          onClick={() => setSelectedNode("ALL")}
          className={`num rounded-lg border px-3 py-1.5 text-xs uppercase tracking-wider transition-all duration-200 active:scale-[0.98] ${
            selectedNode === "ALL"
              ? "border-border bg-raised font-medium text-foreground"
              : "border-border text-muted hover:border-[#2c3648] hover:bg-raised hover:text-foreground"
          }`}
        >
          All nodes
        </button>
        {bundles.map((b) => (
          <button
            key={b.node.node_id}
            onClick={() => setSelectedNode(b.node.node_id)}
            className={`num rounded-lg border px-3 py-1.5 text-xs uppercase tracking-wider transition-all duration-200 active:scale-[0.98] ${
              selectedNode === b.node.node_id
                ? "border-border bg-raised font-medium text-foreground"
                : "border-border text-muted hover:border-[#2c3648] hover:bg-raised hover:text-foreground"
            }`}
          >
            {b.node.node_id}
          </button>
        ))}
      </div>

      {/* Risk overview */}
      <section className="panel mt-4 p-4">
        <p className="label-mono">Risk overview</p>
        <div className="mt-3 space-y-2.5">
          {bundles.map((b) => {
            const prediction = predictionByNode.get(b.node.node_id);
            const score = prediction?.risk_score ?? null;
            const severity = prediction?.severity;
            const pct = score !== null ? Math.round(score * 100) : 0;
            return (
              <div key={b.node.node_id} className="flex items-center gap-4">
                <span className="num w-32 flex-none text-sm">{b.node.node_id}</span>
                <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-raised">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${score !== null ? pct : 0}%`,
                      backgroundColor:
                        severity && SEV_COLOR[severity as Severity]
                          ? SEV_COLOR[severity as Severity]
                          : "#2a3446",
                    }}
                  />
                </div>
                <span className="num w-10 flex-none text-right text-sm">
                  {score !== null ? score.toFixed(2) : <span className="text-faint">—</span>}
                </span>
                <span
                  className={`num w-20 flex-none text-right text-xs uppercase tracking-wider ${
                    severity ? SEV_CLASS[severity] : "text-faint"
                  }`}
                >
                  {severity ?? "no eval"}
                </span>
              </div>
            );
          })}
          {bundles.length === 0 && (
            <p className="text-sm text-faint">Waiting for node evaluations…</p>
          )}
        </div>
      </section>

      {/* Per-node trend panels */}
      <div className="mt-4 space-y-4">
        {visibleBundles.map((bundle) => {
          const scoped = withinRange(bundle.readings);
          const waterValues = scoped
            .map((r) => r.water_level)
            .filter((v): v is number => v !== null);
          const rainValues = scoped
            .map((r) => r.rainfall)
            .filter((v): v is number => v !== null);
          const waterChange = changePct(waterValues);
          const rainChange = changePct(rainValues);

          const chartData = scoped.map((r) => ({
            timestamp: new Date(r.timestamp).toLocaleTimeString(),
            water_level: r.water_level,
            rainfall: r.rainfall,
          }));

          const prediction = predictionByNode.get(bundle.node.node_id);

          return (
            <section key={bundle.node.node_id} className="panel p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="num text-sm font-medium">{bundle.node.node_id}</p>
                  <p className="text-xs text-muted">{bundle.node.name}</p>
                </div>
                <span className="chip">{scoped.length} samples in range</span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-3">
                <div className="min-w-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="label-mono">Water level</p>
                    {waterChange !== null && (
                      <span className={`num text-xs ${waterChange > 0 ? "text-high" : "text-ok"}`}>
                        {waterChange > 0 ? "↑" : "↓"} {Math.abs(waterChange).toFixed(1)}%
                      </span>
                    )}
                  </div>
                  <p className="num mt-1 text-lg font-medium">
                    {waterValues.length > 0 ? (
                      <>
                        {waterValues[waterValues.length - 1]}
                        <span className="ml-1 text-xs font-normal text-muted">cm</span>
                      </>
                    ) : (
                      <span className="text-faint">N/A</span>
                    )}
                  </p>
                  <div className="mt-2">
                    {waterValues.length === 0 ? (
                      <p className="flex h-[120px] items-center justify-center rounded-lg border border-border text-xs text-faint">
                        No historical water data
                      </p>
                    ) : (
                      <ResponsiveContainer width="100%" height={120}>
                        <LineChart data={chartData}>
                          <CartesianGrid stroke="#1d2532" strokeDasharray="3 3" vertical={false} />
                          <XAxis dataKey="timestamp" minTickGap={36} {...AXIS} />
                          <YAxis width={36} domain={["auto", "auto"]} {...AXIS} />
                          <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "#8b95a7" }} />
                          <Line type="monotone" dataKey="water_level" stroke="#3ddc97" strokeWidth={2} dot={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>

                <div className="min-w-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="label-mono">Rainfall</p>
                    {rainChange !== null && (
                      <span className={`num text-xs ${rainChange > 0 ? "text-high" : "text-ok"}`}>
                        {rainChange > 0 ? "↑" : "↓"} {Math.abs(rainChange).toFixed(1)}%
                      </span>
                    )}
                  </div>
                  <p className="num mt-1 text-lg font-medium">
                    {rainValues.length > 0 ? (
                      <>
                        {rainValues[rainValues.length - 1]}
                        <span className="ml-1 text-xs font-normal text-muted">mm/h</span>
                      </>
                    ) : (
                      <span className="text-faint">N/A</span>
                    )}
                  </p>
                  <div className="mt-2">
                    {rainValues.length === 0 ? (
                      <p className="flex h-[120px] items-center justify-center rounded-lg border border-border text-xs text-faint">
                        No historical rainfall data
                      </p>
                    ) : (
                      <ResponsiveContainer width="100%" height={120}>
                        <LineChart data={chartData}>
                          <CartesianGrid stroke="#1d2532" strokeDasharray="3 3" vertical={false} />
                          <XAxis dataKey="timestamp" minTickGap={36} {...AXIS} />
                          <YAxis width={36} domain={["auto", "auto"]} {...AXIS} />
                          <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "#8b95a7" }} />
                          <Line type="monotone" dataKey="rainfall" stroke="#fbbf24" strokeWidth={2} dot={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>

                <div className="min-w-0">
                  <p className="label-mono">Risk score</p>
                  <p className="num mt-1 text-lg font-medium">
                    {prediction ? (
                      <>
                        {prediction.risk_score.toFixed(2)}
                        <span
                          className={`ml-2 text-xs font-medium uppercase tracking-wider ${
                            SEV_CLASS[prediction.severity] ?? "text-muted"
                          }`}
                        >
                          {prediction.severity}
                        </span>
                      </>
                    ) : (
                      <span className="text-faint">No evaluation</span>
                    )}
                  </p>
                  <p className="mt-2 flex h-[120px] items-center justify-center rounded-lg border border-border px-4 text-center text-xs leading-5 text-faint">
                    {prediction
                      ? prediction.reason.slice(0, 140)
                      : "Awaiting the first evaluation cycle for this station."}
                  </p>
                </div>
              </div>
            </section>
          );
        })}

        {visibleBundles.length === 0 && (
          <div className="panel px-4 py-8 text-center">
            <p className="text-sm text-muted">Waiting for node history…</p>
          </div>
        )}
      </div>
    </Container>
  );
}

export default function AnalyticsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-7xl px-4 py-10 text-sm text-muted">
          Loading analytics…
        </div>
      }
    >
      <AnalyticsContent />
    </Suspense>
  );
}
