"use client";

import { Container } from "@/components/ui/layout";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { TelemetryCards } from "@/components/dashboard/TelemetryCards";
import { RiskPanel } from "@/components/dashboard/RiskPanel";
import { AlertRail } from "@/components/alerts/AlertRail";
import { NodeNetwork } from "@/components/dashboard/NodeNetwork";
import { TrendCharts } from "@/components/dashboard/TrendCharts";
import { SimulationControls } from "@/components/dashboard/SimulationControls";
import type { SensorReading, Prediction, Node, Alert, Severity, Hazard } from "@/types/api";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { Suspense, useState, useEffect } from "react";

// MapLibre touches WebGL/DOM at module scope — keep it out of SSR.
const HazardMap = dynamic(() => import("@/components/dashboard/HazardMap"), {
  ssr: false,
  loading: () => (
    <div className="h-[420px] animate-pulse rounded-2xl bg-raised/40 lg:h-full lg:min-h-[460px]" />
  ),
});

function DashboardContent() {
  const searchParams = useSearchParams();
  const mockMode = searchParams.get("mock") === "true";

  const [isMockMode, setIsMockMode] = useState(mockMode);
  const [isConnected, setIsConnected] = useState(true);
  const [lastSync, setLastSync] = useState<Date | null>(null);

  useEffect(() => {
    setIsMockMode(mockMode);
  }, [mockMode]);

  // Fetch data from API client
  const [nodes, setNodes] = useState<Node[]>([]);
  const [readings, setReadings] = useState<SensorReading[]>([]);
  const [history, setHistory] = useState<SensorReading[]>([]);
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [severity, setSeverity] = useState<Severity | null>(null);
  const [hazard, setHazard] = useState<Hazard | null>(null);
  const [riskScore, setRiskScore] = useState<number | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [recommendedAction, setRecommendedAction] = useState<string | null>(null);
  const [latestReadingTimestamp, setLatestReadingTimestamp] = useState<Date | null>(null);

  useEffect(() => {
    async function fetchData() {
      try {
        const { apiClient } = await import("@/lib/api").then((m) => m);
        const nodesData = await apiClient.nodes.list();
        setNodes(nodesData);

        const telemetryData = await apiClient.telemetry.latest();
        setReadings(telemetryData);

        // Find the most recent reading timestamp
        if (telemetryData.length > 0) {
          const allTimestamps = telemetryData
            .map((r) => new Date(r.timestamp))
            .filter((t) => !isNaN(t.getTime()));
          if (allTimestamps.length > 0) {
            const mostRecent = new Date(
              Math.max(...allTimestamps.map((t) => t.getTime()))
            );
            setLatestReadingTimestamp(mostRecent);
          }
        }

        // Historical readings for the trend charts (existing telemetry API)
        const firstNode = nodesData[0];
        if (firstNode) {
          const historyData = await apiClient.telemetry.history(firstNode.node_id, {
            limit: 30,
          });
          setHistory(historyData);
        }

        const predictionsData = await apiClient.predictions.latest();
        setPredictions(predictionsData);

        const alertsData = await apiClient.alerts.list({ active: true });
        setAlerts(alertsData);

        // Determine current severity from latest prediction
        const latestPrediction = predictionsData[predictionsData.length - 1];
        if (latestPrediction) {
          setSeverity(latestPrediction.severity as Severity);
          setHazard(latestPrediction.hazard as Hazard);
          setRiskScore(latestPrediction.risk_score);
          setReason(latestPrediction.reason);
          setRecommendedAction(latestPrediction.recommended_action);
        }

        // Check connection status
        const statusData = await apiClient.network.status();
        setIsConnected(statusData.status === "ok");
        setLastSync(new Date());
      } catch (error) {
        console.error("Failed to fetch dashboard data:", error);
        setIsConnected(false);
      }
    }

    fetchData();
  }, []);

  const onlineNodes = nodes.filter((n) => n.status === "online").length;
  const criticalCount = predictions.filter((p) => p.severity === "CRITICAL").length;

  const handleAcknowledge = async (alertId: string) => {
    try {
      const { apiClient } = await import("@/lib/api");
      await apiClient.alerts.acknowledge(alertId);
      setAlerts((prev) => prev.filter((a) => a.id !== alertId));
    } catch (error) {
      console.error("Failed to acknowledge alert:", error);
    }
  };

  return (
    <Container>
      <DashboardHeader
        isConnected={isConnected}
        lastSync={lastSync}
        isMockMode={isMockMode}
        onlineNodes={onlineNodes}
        totalNodes={nodes.length}
        alertsCount={alerts.length}
        criticalCount={criticalCount}
      />

      {/* Main operations area: map + risk/alerts */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7 xl:col-span-8">
          <HazardMap nodes={nodes} />
        </div>
        <div className="flex flex-col gap-4 lg:col-span-5 xl:col-span-4">
          <RiskPanel
            severity={severity}
            hazard={hazard}
            riskScore={riskScore}
            reason={reason}
            recommendedAction={recommendedAction}
            hasPrediction={predictions.length > 0}
            latestReadingTimestamp={latestReadingTimestamp}
          />
          <AlertRail alerts={alerts} onAcknowledge={handleAcknowledge} />
        </div>
      </div>

      {/* Telemetry strip */}
      <div className="mt-4">
        <TelemetryCards readings={readings} />
      </div>

      {/* Recent sensor trends */}
      <section className="panel mt-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="label-mono">Recent sensor trends</p>
          <span className="chip">
            {history[0]?.node_id ? `Node ${history[0].node_id}` : "No data"}
          </span>
        </div>
        <div className="mt-4">
          {history.length === 0 ? (
            <p className="py-6 text-sm text-faint">No trend data available.</p>
          ) : (
            <TrendCharts readings={history} predictions={predictions} />
          )}
        </div>
      </section>

      {/* Node network */}
      <div className="mt-4">
        <NodeNetwork nodes={nodes} />
      </div>

      {/* Simulation controls (visible only in mock mode) */}
      {isMockMode && (
        <div className="mt-4">
          <SimulationControls
            mockMode={isMockMode}
            onScenarioSelect={() => {}}
            onReset={() => {}}
          />
        </div>
      )}
    </Container>
  );
}

export default function Dashboard() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-7xl px-4 py-10 text-sm text-muted">
          Loading operations…
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
