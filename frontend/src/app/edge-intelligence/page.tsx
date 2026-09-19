"use client";

import Link from "next/link";
import { useState } from "react";
import { CubeIcon, ExclamationTriangleIcon, ClockIcon, CheckCircledIcon, Cross2Icon, MagicWandIcon, BoxIcon, LightningBoltIcon, ArrowUpIcon } from "@radix-ui/react-icons";
import { COLORS } from "@/lib/design-system/tokens";

interface EdgeNode {
  id: string;
  name: string;
  location: string;
  status: 'online' | 'warning' | 'offline';
  latitude: number;
  longitude: number;
  temperature: number;
  humidity: number;
  localRisk: 'low' | 'moderate' | 'high' | 'critical';
  inferenceLatency: number;
  battery: number;
  lastReading: string;
}

const MOCK_NODES: EdgeNode[] = [
  {
    id: "EDGE-001",
    name: "Jharkhand Forest Node",
    location: "23.35°N, 85.33°E",
    status: "online",
    latitude: 23.35,
    longitude: 85.33,
    temperature: 32.4,
    humidity: 24,
    localRisk: "high",
    inferenceLatency: 42,
    battery: 84,
    lastReading: "2 minutes ago",
  },
  {
    id: "EDGE-002",
    name: "District A Sensor",
    location: "23.45°N, 85.43°E",
    status: "online",
    latitude: 23.45,
    longitude: 85.43,
    temperature: 31.8,
    humidity: 28,
    localRisk: "moderate",
    inferenceLatency: 38,
    battery: 92,
    lastReading: "5 minutes ago",
  },
  {
    id: "EDGE-003",
    name: "Rural Monitoring Station",
    location: "23.25°N, 85.23°E",
    status: "warning",
    latitude: 23.25,
    longitude: 85.23,
    temperature: 34.1,
    humidity: 18,
    localRisk: "high",
    inferenceLatency: 55,
    battery: 65,
    lastReading: "15 minutes ago",
  },
  {
    id: "EDGE-004",
    name: "Agricultural Zone Sensor",
    location: "23.15°N, 85.13°E",
    status: "online",
    latitude: 23.15,
    longitude: 85.13,
    temperature: 29.7,
    humidity: 32,
    localRisk: "low",
    inferenceLatency: 35,
    battery: 78,
    lastReading: "8 minutes ago",
  },
  {
    id: "EDGE-005",
    name: "Forest Reserve Node",
    location: "23.55°N, 85.53°E",
    status: "offline",
    latitude: 23.55,
    longitude: 85.53,
    temperature: 0,
    humidity: 0,
    localRisk: "low",
    inferenceLatency: 0,
    battery: 0,
    lastReading: "2 hours ago",
  },
];

const STATUS_CONFIG: Record<EdgeNode['status'], { label: string; color: string; icon: React.ReactNode; dotClass: string }> = {
  online: { label: "ONLINE", color: COLORS.risk.low, icon: <CheckCircledIcon className="w-4 h-4" />, dotClass: "dot-ok" },
  warning: { label: "WARNING", color: COLORS.risk.high, icon: <ExclamationTriangleIcon className="w-4 h-4" />, dotClass: "dot-high" },
  offline: { label: "OFFLINE", color: COLORS.risk.critical, icon: <Cross2Icon className="w-4 h-4" />, dotClass: "dot-off" },
};

const RISK_COLORS: Record<EdgeNode['localRisk'], string> = {
  low: COLORS.risk.low,
  moderate: COLORS.risk.moderate,
  high: COLORS.risk.high,
  critical: COLORS.risk.critical,
};

function MapNodeMarker({ node, onClick }: { node: EdgeNode; onClick: () => void }) {
  const config = STATUS_CONFIG[node.status];
  const riskColor = RISK_COLORS[node.localRisk];
  const left = `${((node.longitude - 85) / 0.5) * 100}%`;
  const top = `${((24 - node.latitude) / 1) * 100}%`;

  return (
    <div
      className="absolute cursor-pointer group"
      style={{ left, top, transform: "translate(-50%, -50%)" }}
      onClick={onClick}
    >
      {/* Glow halo */}
      <div
        className="absolute inset-[-10px] rounded-full opacity-40 group-hover:opacity-70 transition-opacity"
        style={{ background: `radial-gradient(circle, ${config?.color}30 0%, transparent 70%)` }}
      />
      {/* Diamond marker */}
      <div className="relative w-5 h-5 rotate-45 rounded-[3px] border-2 border-white/90 group-hover:scale-125 transition-transform" style={{ backgroundColor: config?.color, boxShadow: `0 0 12px ${config?.color}80, 0 0 0 1px rgba(8,11,16,0.7)` }}>
        <div className="absolute inset-[3px] -rotate-45 rounded-[1px] bg-[#0b1512] flex items-center justify-center">
          <div className={`w-1.5 h-1.5 rounded-full ${config?.dotClass}`} />
        </div>
      </div>
      {/* Label */}
      <div className="absolute left-7 top-1/2 -translate-y-1/2 whitespace-nowrap text-[10px] font-mono font-semibold tracking-wider text-foreground bg-[rgba(10,13,19,0.88)] border border-white/15 px-2 py-0.5 rounded-md opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
        {node.id}
      </div>
    </div>
  );
}

export default function EdgeIntelligencePage() {
  const [selectedNode, setSelectedNode] = useState<EdgeNode | null>(null);
  const [showArchitecture, setShowArchitecture] = useState(false);

  const onlineCount = MOCK_NODES.filter(n => n.status === 'online').length;
  const warningCount = MOCK_NODES.filter(n => n.status === 'warning').length;
  const offlineCount = MOCK_NODES.filter(n => n.status === 'offline').length;
  const activeAlerts = MOCK_NODES.filter(n => n.localRisk === 'high' || n.localRisk === 'critical').length;
  const avgLatency = MOCK_NODES.filter(n => n.status === 'online').reduce((sum, n) => sum + n.inferenceLatency, 0) / onlineCount;

  const metrics = [
    { label: "NODES ONLINE", value: onlineCount, sub: `${onlineCount} / ${MOCK_NODES.length}`, icon: <BoxIcon className="w-5 h-5" />, color: COLORS.risk.low, bg: "rgba(16,185,129,0.10)" },
    { label: "ACTIVE ALERTS", value: activeAlerts, sub: null, icon: <ExclamationTriangleIcon className="w-5 h-5" />, color: COLORS.risk.high, bg: "rgba(234,88,12,0.10)" },
    { label: "INFERENCE STATUS", value: onlineCount > 0 ? "OPERATIONAL" : "DOWN", sub: null, icon: <MagicWandIcon className="w-5 h-5" />, color: COLORS.primary, bg: "rgba(74,222,128,0.10)" },
    { label: "AVG LATENCY", value: onlineCount > 0 ? `${Math.round(avgLatency)}ms` : "0ms", sub: null, icon: <ClockIcon className="w-5 h-5" />, color: COLORS.info, bg: "rgba(59,130,246,0.10)" },
    { label: "TOTAL NODES", value: MOCK_NODES.length, sub: null, icon: <LightningBoltIcon className="w-5 h-5" />, color: COLORS.risk.moderate, bg: "rgba(245,158,11,0.10)" },
  ];

  return (
    <div className="page">
      {/* Page Header */}
      <div className="page-header">
        <div className="eyebrow"><span className="dot dot-ok" />FIELD OPS</div>
        <h1 className="page-header-title">EDGE INTELLIGENCE NETWORK</h1>
        <p className="page-header-subtitle">
          Monitor distributed environmental sensing nodes and edge-based wildfire intelligence.
        </p>
      </div>

      {/* Top Metrics */}
      <div className="mb-24">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          {metrics.map((m) => (
            <div key={m.label} className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5 text-center" style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,0.035)" }}>
              <div className="w-10 h-10 mx-auto mb-3 rounded-xl border border-white/[0.08] bg-white/[0.03] flex items-center justify-center" style={{ color: m.color }}>
                {m.icon}
              </div>
              <div className="num text-2xl font-bold text-foreground mb-1">{m.value}</div>
              <div className="label-mono text-[9px]">{m.label}</div>
              {m.sub && <div className="text-faint text-xs mt-1.5">{m.sub}</div>}
            </div>
          ))}
        </div>
      </div>

      {/* Device Map Section */}
      <section className="mb-24">
        <div className="section-header">
          <div className="section-header-left">
            <div className="eyebrow"><span className="dot dot-ok" />GEO</div>
            <h2 className="section-title">DEVICE NETWORK MAP</h2>
            <p className="text-muted mt-2">
              Geographic distribution of edge sensor nodes
            </p>
          </div>
        </div>

        <div className="card p-0 overflow-hidden">
          <div className="h-[500px] relative" style={{ background: "linear-gradient(135deg, #0a1310 0%, #0f1a16 40%, #111d19 100%)" }}>
            {/* Radial glow backdrop */}
            <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(ellipse 60% 50% at 40% 45%, rgba(74,222,128,0.05) 0%, transparent 70%), radial-gradient(ellipse 40% 40% at 70% 55%, rgba(59,130,246,0.04) 0%, transparent 70%)" }} />

            {/* Subtle grid */}
            <div className="absolute inset-0 pointer-events-none" style={{ backgroundImage: "repeating-linear-gradient(90deg, rgba(255,255,255,0.018) 0 1px, transparent 1px 48px), repeating-linear-gradient(0deg, rgba(255,255,255,0.018) 0 1px, transparent 1px 48px)" }} />

{/* Vignette */}
            <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(ellipse 85% 85% at 50% 45%, transparent 0%, rgba(11,18,16,0.55) 100%)" }} />
            {/* Legend pill */}
            <div className="absolute top-4 left-4 z-10 inline-flex items-center gap-3 px-3.5 py-2 rounded-full border border-white/[0.08] bg-[rgba(11,18,16,0.72)] backdrop-blur-xl" style={{ boxShadow: "0 8px 32px rgba(6,10,9,0.45)" }}>
              <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              <span className="label-mono text-[9px] tracking-[0.18em]">LIVE NETWORK</span>
              <div className="w-px h-3 bg-white/10" />
              <span className="text-[10px] text-muted font-mono">{MOCK_NODES.length} NODES</span>
            </div>

            {/* Node markers */}
            {MOCK_NODES.map((node) => (
              <MapNodeMarker key={node.id} node={node} onClick={() => setSelectedNode(node)} />
            ))}

            {/* Center text when empty */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-20">
              <div className="text-center">
                <CubeIcon className="w-20 h-20 text-muted mx-auto mb-4" />
                <p className="text-muted text-sm font-mono tracking-wider">EDGE DEVICE NETWORK</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Edge vs Cloud Architecture */}
      <section className="mb-24">
        <div className="section-header">
          <div className="section-header-left">
            <div className="eyebrow"><span className="dot dot-ok" />COMPARISON</div>
            <h2 className="section-title">EDGE VS CLOUD INTELLIGENCE</h2>
            <p className="text-muted mt-2">
              Understanding our distributed AI architecture
            </p>
          </div>
          <button
            onClick={() => setShowArchitecture(!showArchitecture)}
            className="btn btn-ghost"
          >
            {showArchitecture ? "Hide Details" : "Show Details"}
          </button>
        </div>

        {showArchitecture ? (
          <div className="card">
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] gap-6 items-start">
              {/* Edge Intelligence */}
              <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-6">
                <div className="text-center mb-6">
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] mb-3">
                    <CubeIcon className="w-4 h-4 text-risk-low" />
                    <span className="label-mono text-[9px]">EDGE</span>
                  </div>
                  <h3 className="card-heading">EDGE INTELLIGENCE</h3>
                </div>

                <div className="space-y-0">
                  <div className="flex items-start gap-4 p-4 rounded-xl border border-white/[0.06] bg-white/[0.015]">
                    <div className="w-9 h-9 rounded-lg border border-white/[0.08] bg-white/[0.03] flex items-center justify-center flex-shrink-0">
                      <CubeIcon className="w-4 h-4 text-risk-low" />
                    </div>
                    <div>
                      <h4 className="text-foreground font-medium text-sm mb-1">Local Sensors</h4>
                      <p className="text-muted text-xs leading-relaxed">
                        Temperature, humidity, smoke detection, and other environmental signals collected in real-time at the edge.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-center py-3">
                    <div className="w-full h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                    <LightningBoltIcon className="w-4 h-4 text-primary mx-2 flex-shrink-0" />
                    <div className="w-full h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                  </div>

                  <div className="flex items-start gap-4 p-4 rounded-xl border border-white/[0.06] bg-white/[0.015]">
                    <div className="w-9 h-9 rounded-lg border border-white/[0.08] bg-white/[0.03] flex items-center justify-center flex-shrink-0">
                      <MagicWandIcon className="w-4 h-4 text-primary" />
                    </div>
                    <div>
                      <h4 className="text-foreground font-medium text-sm mb-1">TinyML</h4>
                      <p className="text-muted text-xs leading-relaxed">
                        Lightweight machine learning models running directly on ESP32 microcontrollers for immediate local risk assessment.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-center py-3">
                    <div className="w-full h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                    <LightningBoltIcon className="w-4 h-4 text-primary mx-2 flex-shrink-0" />
                    <div className="w-full h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                  </div>

                  <div className="flex items-start gap-4 p-4 rounded-xl border border-white/[0.06] bg-white/[0.015]">
                    <div className="w-9 h-9 rounded-lg border border-white/[0.08] bg-white/[0.03] flex items-center justify-center flex-shrink-0">
                      <ExclamationTriangleIcon className="w-4 h-4 text-risk-high" />
                    </div>
                    <div>
                      <h4 className="text-foreground font-medium text-sm mb-1">Immediate Local Risk</h4>
                      <p className="text-muted text-xs leading-relaxed">
                        Real-time wildfire risk assessment at the sensor location, enabling rapid local response without cloud dependency.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Center VS */}
              <div className="hidden lg:flex flex-col items-center justify-center pt-24">
                <div className="w-12 h-12 rounded-full border border-white/[0.12] bg-white/[0.04] flex items-center justify-center mb-3" style={{ boxShadow: "0 0 20px rgba(74,222,128,0.1)" }}>
                  <span className="label-mono text-[10px] font-bold text-primary">VS</span>
                </div>
                <div className="w-px h-16 bg-gradient-to-b from-white/10 via-white/5 to-transparent" />
              </div>

              {/* Cloud Intelligence */}
              <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-6">
                <div className="text-center mb-6">
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] mb-3">
                    <BoxIcon className="w-4 h-4 text-info" />
                    <span className="label-mono text-[9px]">CLOUD</span>
                  </div>
                  <h3 className="card-heading">CLOUD INTELLIGENCE</h3>
                </div>

                <div className="space-y-0">
                  <div className="flex items-start gap-4 p-4 rounded-xl border border-white/[0.06] bg-white/[0.015]">
                    <div className="w-9 h-9 rounded-lg border border-white/[0.08] bg-white/[0.03] flex items-center justify-center flex-shrink-0">
                      <BoxIcon className="w-4 h-4 text-info" />
                    </div>
                    <div>
                      <h4 className="text-foreground font-medium text-sm mb-1">ERA5</h4>
                      <p className="text-muted text-xs leading-relaxed">
                        High-resolution climate reanalysis data providing historical and current weather information for regional analysis.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-center py-3">
                    <div className="w-full h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                    <LightningBoltIcon className="w-4 h-4 text-primary mx-2 flex-shrink-0" />
                    <div className="w-full h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                  </div>

                  <div className="flex items-start gap-4 p-4 rounded-xl border border-white/[0.06] bg-white/[0.015]">
                    <div className="w-9 h-9 rounded-lg border border-white/[0.08] bg-white/[0.03] flex items-center justify-center flex-shrink-0">
                      <svg className="w-4 h-4 text-info" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                      </svg>
                    </div>
                    <div>
                      <h4 className="text-foreground font-medium text-sm mb-1">Terrain</h4>
                      <p className="text-muted text-xs leading-relaxed">
                        Geographic and topographic data including elevation, slope, and aspect for spatial context.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-center py-3">
                    <div className="w-full h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                    <LightningBoltIcon className="w-4 h-4 text-primary mx-2 flex-shrink-0" />
                    <div className="w-full h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                  </div>

                  <div className="flex items-start gap-4 p-4 rounded-xl border border-white/[0.06] bg-white/[0.015]">
                    <div className="w-9 h-9 rounded-lg border border-white/[0.08] bg-white/[0.03] flex items-center justify-center flex-shrink-0">
                      <svg className="w-4 h-4 text-info" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <div>
                      <h4 className="text-foreground font-medium text-sm mb-1">Seasonality</h4>
                      <p className="text-muted text-xs leading-relaxed">
                        Temporal features capturing seasonal patterns and historical fire occurrence trends.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-center py-3">
                    <div className="w-full h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                    <LightningBoltIcon className="w-4 h-4 text-primary mx-2 flex-shrink-0" />
                    <div className="w-full h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                  </div>

                  <div className="flex items-start gap-4 p-4 rounded-xl border border-white/[0.06] bg-white/[0.015]">
                    <div className="w-9 h-9 rounded-lg border border-white/[0.08] bg-white/[0.03] flex items-center justify-center flex-shrink-0">
                      <MagicWandIcon className="w-4 h-4 text-info" />
                    </div>
                    <div>
                      <h4 className="text-foreground font-medium text-sm mb-1">Full PurwaSanket Model</h4>
                      <p className="text-muted text-xs leading-relaxed">
                        Comprehensive AI model combining all data sources for accurate regional risk intelligence and decision support.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-center py-3">
                    <div className="w-full h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                    <LightningBoltIcon className="w-4 h-4 text-primary mx-2 flex-shrink-0" />
                    <div className="w-full h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                  </div>

                  <div className="flex items-start gap-4 p-4 rounded-xl border border-white/[0.06] bg-white/[0.015]">
                    <div className="w-9 h-9 rounded-lg border border-white/[0.08] bg-white/[0.03] flex items-center justify-center flex-shrink-0">
                      <ArrowUpIcon className="w-4 h-4 text-primary" />
                    </div>
                    <div>
                      <h4 className="text-foreground font-medium text-sm mb-1">Regional Risk Intelligence</h4>
                      <p className="text-muted text-xs leading-relaxed">
                        Holistic wildfire risk assessment combining edge sensor data with cloud-based environmental analysis for comprehensive decision support.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-white/[0.06] text-center">
              <p className="text-muted text-sm">
                <strong className="text-foreground">Edge + Cloud = Comprehensive Intelligence</strong>
              </p>
              <p className="text-muted text-xs mt-2 leading-relaxed max-w-2xl mx-auto">
                Our distributed architecture combines the speed and autonomy of edge computing
                with the comprehensive analysis capabilities of cloud-based AI, providing both
                immediate local alerts and strategic regional insights.
              </p>
            </div>
          </div>
        ) : (
          <div className="card text-center py-16">
            <p className="text-muted mb-8 text-sm">
              Click "Show Details" to explore the Edge vs Cloud architecture
            </p>
            <div className="flex items-center justify-center gap-8">
              <div className="flex flex-col items-center gap-3">
                <div className="w-14 h-14 rounded-xl border border-white/[0.08] bg-white/[0.03] flex items-center justify-center">
                  <CubeIcon className="w-6 h-6 text-muted" />
                </div>
                <span className="label-mono text-[10px]">EDGE</span>
              </div>
              <div className="w-10 h-10 rounded-full border border-white/[0.12] bg-white/[0.04] flex items-center justify-center" style={{ boxShadow: "0 0 16px rgba(74,222,128,0.1)" }}>
                <LightningBoltIcon className="w-4 h-4 text-primary" />
              </div>
              <div className="flex flex-col items-center gap-3">
                <div className="w-14 h-14 rounded-xl border border-white/[0.08] bg-white/[0.03] flex items-center justify-center">
                  <BoxIcon className="w-6 h-6 text-muted" />
                </div>
                <span className="label-mono text-[10px]">CLOUD</span>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Node Details Panel */}
      {selectedNode && (
        <section className="mb-24">
          <div className="section-header">
            <div className="section-header-left">
              <div className="eyebrow"><span className="dot dot-ok" />NODE DETAIL</div>
              <h2 className="section-title">EDGE NODE DETAILS</h2>
              <p className="text-muted mt-2">
                {selectedNode.name} — {selectedNode.id}
              </p>
            </div>
            <button
              onClick={() => setSelectedNode(null)}
              className="btn btn-ghost"
            >
              <Cross2Icon className="w-3.5 h-3.5" />
              Close
            </button>
          </div>

          <div className="card">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Col 1: Identity */}
              <div className="space-y-5">
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-4">
                  <span className="label-mono text-[9px]">NODE ID</span>
                  <div className="num text-lg font-bold text-foreground mt-1">{selectedNode.id}</div>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-4">
                  <span className="label-mono text-[9px]">NAME</span>
                  <div className="text-sm text-foreground mt-1">{selectedNode.name}</div>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-4">
                  <span className="label-mono text-[9px]">LOCATION</span>
                  <div className="text-sm text-foreground mt-1 font-mono">{selectedNode.location}</div>
                </div>
              </div>

              {/* Col 2: Status */}
              <div className="space-y-5">
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-4">
                  <span className="label-mono text-[9px]">STATUS</span>
                  <div className="flex items-center gap-2 mt-2">
                    <span
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold"
                      style={{
                        backgroundColor: STATUS_CONFIG[selectedNode.status].color + '1A',
                        border: `1px solid ${STATUS_CONFIG[selectedNode.status].color}33`,
                        color: STATUS_CONFIG[selectedNode.status].color,
                      }}
                    >
                      {STATUS_CONFIG[selectedNode.status].icon}
                      {STATUS_CONFIG[selectedNode.status].label}
                    </span>
                  </div>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-4">
                  <span className="label-mono text-[9px]">LOCAL RISK</span>
                  <div className="flex items-center gap-2 mt-2">
                    <span
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold"
                      style={{
                        backgroundColor: RISK_COLORS[selectedNode.localRisk] + '1A',
                        border: `1px solid ${RISK_COLORS[selectedNode.localRisk]}33`,
                        color: RISK_COLORS[selectedNode.localRisk],
                      }}
                    >
                      {selectedNode.localRisk.toUpperCase()}
                    </span>
                  </div>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-4">
                  <span className="label-mono text-[9px]">LAST READING</span>
                  <div className="text-sm text-foreground mt-1">{selectedNode.lastReading}</div>
                </div>
              </div>

              {/* Col 3: Telemetry */}
              <div className="space-y-5">
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-4">
                  <span className="label-mono text-[9px]">TEMPERATURE</span>
                  <div className="num text-lg font-bold text-foreground mt-1">{selectedNode.temperature}°C</div>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-4">
                  <span className="label-mono text-[9px]">HUMIDITY</span>
                  <div className="num text-lg font-bold text-foreground mt-1">{selectedNode.humidity}%</div>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-4">
                  <span className="label-mono text-[9px]">BATTERY</span>
                  <div className="flex items-center gap-3 mt-2">
                    <span className="num text-lg font-bold text-foreground">{selectedNode.battery}%</span>
                    <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: "rgba(255,255,255,0.06)" }}>
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${selectedNode.battery}%`,
                          backgroundColor: COLORS.primary,
                          boxShadow: `0 0 8px ${COLORS.primary}50`,
                        }}
                      />
                    </div>
                  </div>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-4">
                  <span className="label-mono text-[9px]">INFERENCE LATENCY</span>
                  <div className="num text-lg font-bold text-foreground mt-1">{selectedNode.inferenceLatency}ms</div>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-white/[0.06]">
              <div className="flex items-center justify-between">
                <span className="label-mono text-[9px]">ACTIONS</span>
                <div className="flex gap-3">
                  <Link href={`/prediction?location=${encodeURIComponent(selectedNode.name)}`} className="btn btn-primary text-[10px]">
                    Run Prediction
                  </Link>
                  <button className="btn btn-ghost text-[10px]">
                    View History
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Node List (when no node selected) */}
      {!selectedNode && (
        <section className="mb-24">
          <div className="section-header">
            <div className="section-header-left">
              <div className="eyebrow"><span className="dot dot-ok" />FLEET</div>
              <h2 className="section-title">NODE LIST</h2>
              <p className="text-muted mt-2">
                All edge sensor nodes in the network
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.08] overflow-hidden" style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,0.035), 0 2px 6px rgba(6,10,9,0.45)" }}>
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/[0.06]">
                  <th className="text-left py-3 px-5 label-mono text-[9px] text-faint">NODE ID</th>
                  <th className="text-left py-3 px-5 label-mono text-[9px] text-faint">NAME</th>
                  <th className="text-left py-3 px-5 label-mono text-[9px] text-faint">STATUS</th>
                  <th className="text-left py-3 px-5 label-mono text-[9px] text-faint">LOCAL RISK</th>
                  <th className="text-left py-3 px-5 label-mono text-[9px] text-faint">LAST READING</th>
                </tr>
              </thead>
              <tbody>
                {MOCK_NODES.map((node) => {
                  const statusConfig = STATUS_CONFIG[node.status];
                  const riskColor = RISK_COLORS[node.localRisk];
                  return (
                    <tr
                      key={node.id}
                      className="border-b border-white/[0.04] hover:bg-white/[0.02] transition-colors cursor-pointer"
                      onClick={() => setSelectedNode(node)}
                    >
                      <td className="py-3 px-5">
                        <span className="num text-sm font-semibold">{node.id}</span>
                      </td>
                      <td className="py-3 px-5 text-sm text-foreground-secondary">{node.name}</td>
                      <td className="py-3 px-5">
                        <span
                          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold"
                          style={{
                            backgroundColor: statusConfig.color + '1A',
                            border: `1px solid ${statusConfig.color}33`,
                            color: statusConfig.color,
                          }}
                        >
                          {statusConfig.icon}
                          {statusConfig.label}
                        </span>
                      </td>
                      <td className="py-3 px-5">
                        <span
                          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold"
                          style={{
                            backgroundColor: riskColor + '1A',
                            border: `1px solid ${riskColor}33`,
                            color: riskColor,
                          }}
                        >
                          {node.localRisk.toUpperCase()}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-muted text-xs">{node.lastReading}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
