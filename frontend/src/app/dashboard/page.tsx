"use client";

import { Container } from "@/components/ui/layout";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { CommandStrip } from "@/components/dashboard/CommandStrip";
import { TelemetryCards } from "@/components/dashboard/TelemetryCards";
import { RiskPanel } from "@/components/dashboard/RiskPanel";
import { AlertRail } from "@/components/alerts/AlertRail";
import { NodeNetwork } from "@/components/dashboard/NodeNetwork";
import { TrendCharts } from "@/components/dashboard/TrendCharts";
import { SimulationControls } from "@/components/dashboard/SimulationControls";
import { Breadcrumb, buildPilotTrail } from "@/components/dashboard/Breadcrumb";
import { MetaIntelligencePanel } from "@/components/dashboard/MetaIntelligencePanel";
import {
  evaluationService,
  buildEvaluationInput,
  type EvaluationRun,
} from "@/lib/evaluation/LLMEvaluationService";
import {
  fetchPrediction,
  type InferencePrediction,
  type InferenceStatus,
} from "@/lib/api/inference";
import {
  buildScenarioSeries,
  DEMO_STATION,
  SCENARIOS,
  type ScenarioKey,
} from "@/lib/demo/scenarios";
import type { SensorReading, Prediction, Node, Alert, Severity, Hazard } from "@/types/api";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { Suspense, useState, useEffect, useMemo, useCallback, useRef } from "react";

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
  const scenarioParam = searchParams.get("scenario");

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
  const [aiRun, setAiRun] = useState<EvaluationRun | null>(null);
  const [ml, setMl] = useState<InferenceStatus | null>(null);

  // Active demo scenario + its synthetic-but-realistic telemetry week
  const [scenario, setScenario] = useState<ScenarioKey | null>(null);
  // Geographic drilldown focus (breadcrumb -> map easing)
  const [focus, setFocus] = useState<{ lng: number; lat: number; zoom: number; key: number } | null>(null);
  const [scenarioSeries, setScenarioSeries] = useState<ReturnType<typeof buildScenarioSeries> | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const { apiClient } = await import("@/lib/api").then((m) => m);
      const nodesData = await apiClient.nodes.list();
      setNodes(nodesData);

      const telemetryData = await apiClient.telemetry.latest();
      setReadings(telemetryData);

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
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Deep-link support: /dashboard?scenario=critical arms a demo scenario as
  // soon as the base feed is loaded.
  const scenarioApplied = useRef(false);
  useEffect(() => {
    if (scenarioApplied.current || scenario) return;
    if (nodes.length === 0 || readings.length === 0) return;
    if (scenarioParam && scenarioParam in SCENARIOS) {
      scenarioApplied.current = true;
      const key = scenarioParam as ScenarioKey;
      setScenario(key);
      setScenarioSeries(buildScenarioSeries(key));
    }
  }, [nodes, readings, scenarioParam, scenario]);

  const floodNodeId = nodes[0]?.node_id ?? "";
  const breadcrumbTrail = useMemo(
    () => buildPilotTrail(floodNodeId || "JH-FLD-001"),
    [floodNodeId]
  );
  const [breadcrumbIndex, setBreadcrumbIndex] = useState(3); // Jamshedpur

  const applyScenario = useCallback((key: ScenarioKey) => {
    setScenario(key);
    setScenarioSeries(buildScenarioSeries(key));
  }, []);

  const handleReset = useCallback(() => {
    setScenario(null);
    setScenarioSeries(null);
    setAlerts((prev) => prev.filter((a) => !a.id.startsWith("scenario-")));
    fetchData();
  }, [fetchData]);

  // Effective feed: when a scenario is armed, its synthetic week replaces the
  // flood node's telemetry (other nodes keep their live/mock readings) and the
  // flood node is shown at the real CWC gauge position.
  const effNodes = useMemo(() => {
    if (!scenario || nodes.length === 0) return nodes;
    return nodes.map((n, i) =>
      i === 0
        ? { ...n, latitude: DEMO_STATION.latitude, longitude: DEMO_STATION.longitude }
        : n
    );
  }, [nodes, scenario]);

  const effReadings = useMemo(() => {
    if (!scenarioSeries || !scenario) return readings;
    const last = scenarioSeries[scenarioSeries.length - 1];
    const simulated: SensorReading = {
      id: `scenario-${scenario}-latest`,
      node_id: floodNodeId,
      timestamp: last.timestamp,
      water_level: last.water_level,
      rainfall: last.rainfall,
      temperature: last.temperature,
      humidity: last.humidity,
      smoke_level: null,
      air_quality: null,
      soil_moisture: null,
      source: "simulated",
      simulation: true,
    };
    return [simulated, ...readings.filter((r) => r.node_id !== floodNodeId)];
  }, [scenarioSeries, scenario, readings, floodNodeId]);

  const effHistory = useMemo(() => {
    if (!scenarioSeries || !scenario) return history;
    return scenarioSeries.map((p, i): SensorReading => ({
      id: `scenario-${scenario}-${i}`,
      node_id: floodNodeId,
      timestamp: p.timestamp,
      water_level: p.water_level,
      rainfall: p.rainfall,
      temperature: p.temperature,
      humidity: p.humidity,
      smoke_level: null,
      air_quality: null,
      soil_moisture: null,
      source: "simulated",
      simulation: true,
    }));
  }, [scenarioSeries, scenario, history, floodNodeId]);

  const latestReadingTimestamp = useMemo(() => {
    const times = effReadings
      .map((r) => new Date(r.timestamp).getTime())
      .filter((t) => !isNaN(t));
    return times.length > 0 ? new Date(Math.max(...times)) : null;
  }, [effReadings]);

  // Hybrid evaluation: the local/edge assessment always runs on the deployed
  // node network's own feed (its rule thresholds are tuned to that instrument
  // scale); the trained model above assesses the CWC gauge. An LLM-enhanced
  // analysis is requested from the backend only on significant changes
  // (debounced inside the controller — never per raw reading).
  useEffect(() => {
    if (readings.length === 0 || nodes.length === 0) return;
    const reading = readings.find((r) => r.node_id === nodes[0]?.node_id) ?? readings[0];
    const nodeHistory = history.filter((h) => h.node_id === reading.node_id);
    const input = buildEvaluationInput(reading, nodeHistory);
    let cancelled = false;
    evaluationService.runEvaluation(input).then((run) => {
      if (!cancelled) setAiRun(run);
    });
    return () => {
      cancelled = true;
    };
  }, [readings, nodes, history]);

  // Real ML inference: score the featured station through the backend model
  // using its actual telemetry window (latest reading + hourly history).
  // In a demo scenario the payload targets the real trained CWC station so
  // the model scores it with its own trained per-station threshold.
  useEffect(() => {
    if (effReadings.length === 0 || effNodes.length === 0 || effHistory.length === 0) return;
    const node = effNodes[0];
    const nodeHistory = effHistory
      .filter((h) => h.node_id === node.node_id)
      .map((h) => ({
        timestamp: new Date(h.timestamp).toISOString(),
        water_level: h.water_level ?? undefined,
        rainfall: h.rainfall ?? undefined,
      }));
    const reading = effReadings.find((r) => r.node_id === node.node_id) ?? effReadings[0];
    const payload = {
      station_id: scenario ? DEMO_STATION.stationId : node.node_id,
      timestamp: new Date(reading.timestamp).toISOString(),
      water_level: reading.water_level ?? undefined,
      rainfall: reading.rainfall ?? undefined,
      readings: nodeHistory,
    };

    let cancelled = false;
    setMl({ state: "loading" });
    fetchPrediction(payload)
      .then((prediction) => {
        if (!cancelled) setMl({ state: "online", prediction });
      })
      .catch((error: Error) => {
        if (!cancelled) setMl({ state: "error", message: error.message });
      });
    return () => {
      cancelled = true;
    };
  }, [effReadings, effNodes, effHistory, scenario]);

  // Scenario alert: derived from the REAL model response (level + score come
  // straight from POST /predict — nothing here is hardcoded per scenario).
  useEffect(() => {
    if (!scenario || ml?.state !== "online" || effNodes.length === 0) return;
    const p: InferencePrediction = ml.prediction;
    const sev: Severity =
      p.risk_level === "CRITICAL"
        ? "CRITICAL"
        : p.risk_level === "HIGH"
          ? "HIGH"
          : p.risk_level === "MEDIUM" || p.risk_level === "INDICATIVE"
            ? "MEDIUM"
            : "LOW";
    const nowIso = new Date().toISOString();
    const alert: Alert = {
      id: `scenario-${scenario}`,
      node_id: effNodes[0].node_id,
      timestamp: nowIso,
      hazard: "flood",
      severity: sev,
      message: `${SCENARIOS[scenario].label} conditions at the ${DEMO_STATION.stationId} gauge (${DEMO_STATION.river} river) — ML model scores P(high stage · ${p.horizon_hours} h) at ${(p.risk_score * 100).toFixed(0)}%.`,
      risk_score: p.risk_score,
      acknowledged: false,
      acknowledged_at: null,
      created_at: nowIso,
    };
    setAlerts((prev) => [alert, ...prev.filter((a) => !a.id.startsWith("scenario-"))]);
  }, [scenario, ml, effNodes]);

  const onlineNodes = effNodes.filter((n) => n.status === "online").length;
  const criticalCount = alerts.filter((a) => a.severity === "CRITICAL").length;
  const scenarioLabel = scenario ? SCENARIOS[scenario].label : null;
  const stationLabel = scenario
    ? `${DEMO_STATION.stationId} gauge · ${DEMO_STATION.river}`
    : null;

  const handleAcknowledge = async (alertId: string) => {
    if (alertId.startsWith("scenario-")) {
      setAlerts((prev) => prev.filter((a) => a.id !== alertId));
      return;
    }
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
        totalNodes={effNodes.length}
        alertsCount={alerts.length}
        criticalCount={criticalCount}
        mlStatus={ml}
        scenarioLabel={scenarioLabel}
      />

      {/* System status + pipeline story (sensor → edge AI → prediction → warning → action) */}
      <div className="mt-4">
        <CommandStrip
          ml={ml}
          aiRun={aiRun}
          onlineNodes={onlineNodes}
          totalNodes={effNodes.length}
          alertsCount={alerts.length}
          criticalCount={criticalCount}
          recommendedAction={aiRun?.result.recommended_action ?? recommendedAction}
          scenarioLabel={scenarioLabel}
          stationLabel={stationLabel}
        />
      </div>

      {/* Pilot drilldown: India / Jharkhand / East Singhbhum / Jamshedpur / node */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-panel px-4 py-2.5">
        <Breadcrumb
          trail={breadcrumbTrail}
          activeIndex={breadcrumbIndex}
          onSelect={(i) => {
            setBreadcrumbIndex(i);
            setFocus({ ...breadcrumbTrail[i].focus, key: Date.now() });
          }}
        />
        <span className="text-[10px] uppercase tracking-[0.14em] text-faint">
          Pilot deployment · East Singhbhum district
        </span>
      </div>

      {/* Main operations area: map + risk/alerts */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7 xl:col-span-8">
          <HazardMap
            nodes={effNodes}
            alerts={alerts}
            readings={effReadings}
            predictions={predictions}
            live={isConnected}
            simulation={isMockMode || scenario !== null}
            ml={ml}
            mlNodeId={floodNodeId || null}
            focus={focus}
          />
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
            aiRun={aiRun}
            ml={ml}
            stationLabel={stationLabel}
            localScope={scenarioLabel ? "Deployed node network" : null}
          />
          <AlertRail alerts={alerts} onAcknowledge={handleAcknowledge} />
        </div>
      </div>

      {/* Meta-intelligence layer: trust / mesh / blind spots / action priorities */}
      <div className="mt-4">
        <MetaIntelligencePanel
          history={history}
          ml={ml}
          severity={severity}
          floodNodeId={floodNodeId || "JH-FLD-001"}
        />
      </div>

      {/* Demo scenario controls — kept above the supporting detail panels */}
      <div className="mt-4">
        <SimulationControls
          activeScenario={scenario}
          onScenarioSelect={applyScenario}
          onReset={handleReset}
        />
      </div>

      {/* Telemetry strip */}
      <div className="mt-4">
        <TelemetryCards readings={effReadings} />
      </div>

      {/* Recent sensor trends */}
      <section className="panel mt-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="label-mono">Recent sensor trends</p>
          <span className="chip">
            {effHistory[0]?.node_id ? `Node ${effHistory[0].node_id}` : "No data"}
          </span>
        </div>
        <div className="mt-4">
          {effHistory.length === 0 ? (
            <p className="py-6 text-sm text-faint">No trend data available.</p>
          ) : (
            <TrendCharts readings={effHistory} predictions={predictions} />
          )}
        </div>
      </section>

      {/* Node network */}
      <div className="mt-4">
        <NodeNetwork nodes={effNodes} />
      </div>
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
