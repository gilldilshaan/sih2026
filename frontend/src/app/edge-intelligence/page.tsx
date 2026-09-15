"use client";

import Link from "next/link";
import { useState } from "react";
import { CubeIcon, ExclamationTriangleIcon, ClockIcon, CheckCircledIcon, Cross2Icon, MagicWandIcon, BoxIcon, LightningBoltIcon, ArrowUpIcon } from "@radix-ui/react-icons";
import { COLORS } from "@/lib/design-system/tokens";

// Mock edge node data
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

const STATUS_CONFIG: Record<EdgeNode['status'], { label: string; color: string; icon: React.ReactNode }> = {
  online: { label: "ONLINE", color: COLORS.risk.low, icon: <CheckCircledIcon className="w-4 h-4" /> },
  warning: { label: "WARNING", color: COLORS.risk.high, icon: <ExclamationTriangleIcon className="w-4 h-4" /> },
  offline: { label: "OFFLINE", color: COLORS.risk.critical, icon: <Cross2Icon className="w-4 h-4" /> },
};

const RISK_COLORS: Record<EdgeNode['localRisk'], string> = {
  low: COLORS.risk.low,
  moderate: COLORS.risk.moderate,
  high: COLORS.risk.high,
  critical: COLORS.risk.critical,
};

export default function EdgeIntelligencePage() {
  const [selectedNode, setSelectedNode] = useState<EdgeNode | null>(null);
  const [showArchitecture, setShowArchitecture] = useState(false);

  const onlineCount = MOCK_NODES.filter(n => n.status === 'online').length;
  const warningCount = MOCK_NODES.filter(n => n.status === 'warning').length;
  const offlineCount = MOCK_NODES.filter(n => n.status === 'offline').length;
  const activeAlerts = MOCK_NODES.filter(n => n.localRisk === 'high' || n.localRisk === 'critical').length;
  const avgLatency = MOCK_NODES.filter(n => n.status === 'online').reduce((sum, n) => sum + n.inferenceLatency, 0) / onlineCount;

  return (
    <div className="page">
      {/* Page Header */}
      <div className="page-header">
        <h1 className="page-header-title">EDGE INTELLIGENCE NETWORK</h1>
        <p className="page-header-subtitle">
          Monitor distributed environmental sensing nodes and edge-based wildfire intelligence.
        </p>
      </div>

      {/* Top Metrics */}
      <div className="mb-24">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-16">
          <div className="card text-center">
            <div className="w-12 h-12 mx-auto mb-8 rounded-full bg-risk-low-bg flex items-center justify-center">
              <BoxIcon className="w-6 h-6 text-risk-low" />
            </div>
            <div className="num text-3xl">{onlineCount}</div>
            <span className="label-mono text-sm">NODES ONLINE</span>
            <div className="text-muted text-sm mt-4">{onlineCount} / {MOCK_NODES.length}</div>
          </div>
          
          <div className="card text-center">
            <div className="w-12 h-12 mx-auto mb-8 rounded-full bg-risk-high-bg flex items-center justify-center">
              <ExclamationTriangleIcon className="w-6 h-6 text-risk-high" />
            </div>
            <div className="num text-3xl">{activeAlerts}</div>
            <span className="label-mono text-sm">ACTIVE ALERTS</span>
          </div>
          
          <div className="card text-center">
            <div className="w-12 h-12 mx-auto mb-8 rounded-full bg-primary/10 flex items-center justify-center">
              <MagicWandIcon className="w-6 h-6 text-primary" />
            </div>
            <div className="num text-3xl">{onlineCount > 0 ? "OPERATIONAL" : "DOWN"}</div>
            <span className="label-mono text-sm">EDGE INFERENCE STATUS</span>
          </div>
          
          <div className="card text-center">
            <div className="w-12 h-12 mx-auto mb-8 rounded-full bg-info-bg flex items-center justify-center">
              <ClockIcon className="w-6 h-6 text-info" />
            </div>
            <div className="num text-3xl">{onlineCount > 0 ? Math.round(avgLatency) : 0}ms</div>
            <span className="label-mono text-sm">AVERAGE LATENCY</span>
          </div>
          
          <div className="card text-center">
            <div className="w-12 h-12 mx-auto mb-8 rounded-full bg-risk-moderate-bg flex items-center justify-center">
              <LightningBoltIcon className="w-6 h-6 text-risk-moderate" />
            </div>
            <div className="num text-3xl">{MOCK_NODES.length}</div>
            <span className="label-mono text-sm">TOTAL NODES</span>
          </div>
        </div>
      </div>

      {/* Device Map Section */}
      <section className="mb-24">
        <div className="section-header">
          <div className="section-header-left">
            <h2 className="section-title">DEVICE NETWORK MAP</h2>
            <p className="text-muted mt-2">
              Geographic distribution of edge sensor nodes
            </p>
          </div>
        </div>

        <div className="card p-0 overflow-hidden">
          <div className="h-[500px] bg-elevated-surface relative">
            {/* Map placeholder */}
            <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-surface to-elevated-surface">
              <div className="text-center">
                 <div className="w-32 h-32 mx-auto mb-8 rounded-full border-2 border-dashed border-border flex items-center justify-center">
                   <CubeIcon className="w-16 h-16 text-muted" />
                 </div>
                <p className="text-muted text-body">Edge Device Network Map</p>
                <p className="text-faint text-meta mt-2">Interactive visualization of sensor node locations</p>
              </div>
            </div>

            {/* Device markers */}
            {MOCK_NODES.map((node, index) => {
              const config = STATUS_CONFIG[node.status];
              const riskColor = RISK_COLORS[node.localRisk];
              return (
                <div
                  key={node.id}
                  className="absolute cursor-pointer hover:scale-110 transition-transform"
                  style={{
                    left: `${((node.longitude - 85) / 0.5) * 100}%`,
                    top: `${((24 - node.latitude) / 1) * 100}%`,
                  }}
                  onClick={() => setSelectedNode(node)}
                >
                  <div className="flex flex-col items-center gap-2">
                    {/* Status indicator */}
                    <div
                      className="w-6 h-6 rounded-full border-2 border-background flex items-center justify-center"
                      style={{
                        backgroundColor: config?.color,
                        boxShadow: `0 0 12px ${config?.color}80`,
                      }}
                    >
                      {config?.icon}
                    </div>
                    {/* Risk indicator */}
                    <div
                      className="w-4 h-4 rounded-full"
                      style={{ backgroundColor: riskColor }}
                    />
                    {/* Node label */}
                    <div className="text-xs text-muted bg-background/80 px-4 py-1 rounded">
                      {node.id}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Edge vs Cloud Architecture */}
      <section className="mb-24">
        <div className="section-header">
          <div className="section-header-left">
            <h2 className="section-title">EDGE VS CLOUD INTELLIGENCE</h2>
            <p className="text-muted mt-2">
              Understanding our distributed AI architecture
            </p>
          </div>
          <button
            onClick={() => setShowArchitecture(!showArchitecture)}
            className="flex items-center gap-2 text-primary hover:text-primary-soft transition-colors"
          >
            <span className="text-sm font-medium">
              {showArchitecture ? "Hide Details" : "Show Details"}
            </span>
          </button>
        </div>

        {showArchitecture ? (
          <div className="card">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-20">
              {/* Edge Intelligence */}
              <div className="space-y-16">
                <h3 className="card-heading text-center">EDGE INTELLIGENCE</h3>
                
                <div className="space-y-12">
                  <div className="flex items-start gap-8">
                    <div className="w-10 h-10 rounded-full bg-risk-low-bg flex items-center justify-center flex-shrink-0">
                      <CubeIcon className="w-5 h-5 text-risk-low" />
                    </div>
                    <div>
                      <h4 className="text-foreground font-medium mb-2">Local Sensors</h4>
                      <p className="text-muted text-body">
                        Temperature, humidity, smoke detection, and other environmental signals collected in real-time at the edge.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-center py-8">
                    <div className="w-full h-0.5 bg-border" />
                    <LightningBoltIcon className="w-6 h-6 text-primary -rotate-90" />
                    <div className="w-full h-0.5 bg-border" />
                  </div>

                  <div className="flex items-start gap-8">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <MagicWandIcon className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <h4 className="text-foreground font-medium mb-2">TinyML</h4>
                      <p className="text-muted text-body">
                        Lightweight machine learning models running directly on ESP32 microcontrollers for immediate local risk assessment.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-center py-8">
                    <div className="w-full h-0.5 bg-border" />
                    <LightningBoltIcon className="w-6 h-6 text-primary -rotate-90" />
                    <div className="w-full h-0.5 bg-border" />
                  </div>

                  <div className="flex items-start gap-8">
                    <div className="w-10 h-10 rounded-full bg-risk-high-bg flex items-center justify-center flex-shrink-0">
                      <ExclamationTriangleIcon className="w-5 h-5 text-risk-high" />
                    </div>
                    <div>
                      <h4 className="text-foreground font-medium mb-2">Immediate Local Risk</h4>
                      <p className="text-muted text-body">
                        Real-time wildfire risk assessment at the sensor location, enabling rapid local response without cloud dependency.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Cloud Intelligence */}
              <div className="space-y-16">
                <h3 className="card-heading text-center">CLOUD INTELLIGENCE</h3>
                
                <div className="space-y-12">
                  <div className="flex items-start gap-8">
                    <div className="w-10 h-10 rounded-full bg-info-bg flex items-center justify-center flex-shrink-0">
                      <BoxIcon className="w-5 h-5 text-info" />
                    </div>
                    <div>
                      <h4 className="text-foreground font-medium mb-2">ERA5</h4>
                      <p className="text-muted text-body">
                        High-resolution climate reanalysis data providing historical and current weather information for regional analysis.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-center py-8">
                    <div className="w-full h-0.5 bg-border" />
                    <LightningBoltIcon className="w-6 h-6 text-primary -rotate-90" />
                    <div className="w-full h-0.5 bg-border" />
                  </div>

                  <div className="flex items-start gap-8">
                    <div className="w-10 h-10 rounded-full bg-info-bg flex items-center justify-center flex-shrink-0">
                      <svg className="w-5 h-5 text-info" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                      </svg>
                    </div>
                    <div>
                      <h4 className="text-foreground font-medium mb-2">Terrain</h4>
                      <p className="text-muted text-body">
                        Geographic and topographic data including elevation, slope, and aspect for spatial context.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-center py-8">
                    <div className="w-full h-0.5 bg-border" />
                    <LightningBoltIcon className="w-6 h-6 text-primary -rotate-90" />
                    <div className="w-full h-0.5 bg-border" />
                  </div>

                  <div className="flex items-start gap-8">
                    <div className="w-10 h-10 rounded-full bg-info-bg flex items-center justify-center flex-shrink-0">
                      <svg className="w-5 h-5 text-info" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <div>
                      <h4 className="text-foreground font-medium mb-2">Seasonality</h4>
                      <p className="text-muted text-body">
                        Temporal features capturing seasonal patterns and historical fire occurrence trends.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-center py-8">
                    <div className="w-full h-0.5 bg-border" />
                    <LightningBoltIcon className="w-6 h-6 text-primary -rotate-90" />
                    <div className="w-full h-0.5 bg-border" />
                  </div>

                  <div className="flex items-start gap-8">
                    <div className="w-10 h-10 rounded-full bg-info-bg flex items-center justify-center flex-shrink-0">
                      <MagicWandIcon className="w-5 h-5 text-info" />
                    </div>
                    <div>
                      <h4 className="text-foreground font-medium mb-2">Full PurwaSanket Model</h4>
                      <p className="text-muted text-body">
                        Comprehensive AI model combining all data sources for accurate regional risk intelligence and decision support.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-center py-8">
                    <div className="w-full h-0.5 bg-border" />
                    <LightningBoltIcon className="w-6 h-6 text-primary -rotate-90" />
                    <div className="w-full h-0.5 bg-border" />
                  </div>

                  <div className="flex items-start gap-8">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <ArrowUpIcon className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <h4 className="text-foreground font-medium mb-2">Regional Risk Intelligence</h4>
                      <p className="text-muted text-body">
                        Holistic wildfire risk assessment combining edge sensor data with cloud-based environmental analysis for comprehensive decision support.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-16 pt-16 border-t border-border text-center">
              <p className="text-muted">
                <strong className="text-foreground">Edge + Cloud = Comprehensive Intelligence</strong>
              </p>
              <p className="text-muted text-body mt-4">
                Our distributed architecture combines the speed and autonomy of edge computing 
                with the comprehensive analysis capabilities of cloud-based AI, providing both 
                immediate local alerts and strategic regional insights.
              </p>
            </div>
          </div>
        ) : (
          <div className="card text-center py-20">
            <p className="text-muted mb-8">
              Click "Show Details" to explore the Edge vs Cloud architecture
            </p>
            <div className="flex items-center justify-center gap-16">
              <div className="flex flex-col items-center gap-4">
                <CubeIcon className="w-12 h-12 text-muted" />
                <span className="label-mono text-sm">EDGE</span>
              </div>
              <LightningBoltIcon className="w-8 h-8 text-primary" />
              <div className="flex flex-col items-center gap-4">
                <BoxIcon className="w-12 h-12 text-muted" />
                <span className="label-mono text-sm">CLOUD</span>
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
              <h2 className="section-title">EDGE NODE DETAILS</h2>
              <p className="text-muted mt-2">
                {selectedNode.name} - {selectedNode.id}
              </p>
            </div>
            <button
              onClick={() => setSelectedNode(null)}
              className="flex items-center gap-2 text-muted hover:text-foreground transition-colors"
            >
              <Cross2Icon className="w-4 h-4" />
              <span className="text-sm font-medium">Close</span>
            </button>
          </div>

          <div className="card">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-16">
              <div className="space-y-12">
                <div>
                  <span className="label-mono text-sm">NODE ID</span>
                  <div className="num text-body-large mt-2">{selectedNode.id}</div>
                </div>
                <div>
                  <span className="label-mono text-sm">NAME</span>
                  <div className="text-body mt-2">{selectedNode.name}</div>
                </div>
                <div>
                  <span className="label-mono text-sm">LOCATION</span>
                  <div className="text-body mt-2">{selectedNode.location}</div>
                </div>
              </div>

              <div className="space-y-12">
                <div>
                  <span className="label-mono text-sm">STATUS</span>
                  <div className="flex items-center gap-4 mt-2">
                    <span
                      className="inline-flex items-center gap-2 px-8 py-4 rounded-full text-sm font-medium"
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
                <div>
                  <span className="label-mono text-sm">LOCAL RISK</span>
                  <div className="flex items-center gap-4 mt-2">
                    <span
                      className="inline-flex items-center gap-2 px-8 py-4 rounded-full text-sm font-medium"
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
                <div>
                  <span className="label-mono text-sm">LAST READING</span>
                  <div className="text-body mt-2">{selectedNode.lastReading}</div>
                </div>
              </div>

              <div className="space-y-12">
                <div>
                  <span className="label-mono text-sm">TEMPERATURE</span>
                  <div className="flex items-baseline gap-2 mt-2">
                    <span className="num text-body-large">{selectedNode.temperature}°C</span>
                  </div>
                </div>
                <div>
                  <span className="label-mono text-sm">HUMIDITY</span>
                  <div className="flex items-baseline gap-2 mt-2">
                    <span className="num text-body-large">{selectedNode.humidity}%</span>
                  </div>
                </div>
                <div>
                  <span className="label-mono text-sm">BATTERY</span>
                  <div className="flex items-center gap-4 mt-2">
                    <span className="num text-body-large">{selectedNode.battery}%</span>
                    <div className="flex-1 h-4 bg-raised rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary transition-all duration-300"
                        style={{ width: `${selectedNode.battery}%` }}
                      />
                    </div>
                  </div>
                </div>
                <div>
                  <span className="label-mono text-sm">INFERENCE LATENCY</span>
                  <div className="flex items-baseline gap-2 mt-2">
                    <span className="num text-body-large">{selectedNode.inferenceLatency}ms</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-16 pt-16 border-t border-border">
              <div className="flex items-center justify-between">
                <span className="label-mono text-sm">ACTIONS</span>
                <div className="flex gap-8">
                  <Link href={`/prediction?location=${encodeURIComponent(selectedNode.name)}`} className="text-primary text-sm font-medium hover:text-primary-soft transition-colors">
                    Run Prediction
                  </Link>
                  <button className="text-muted text-sm font-medium hover:text-foreground transition-colors">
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
              <h2 className="section-title">NODE LIST</h2>
              <p className="text-muted mt-2">
                All edge sensor nodes in the network
              </p>
            </div>
          </div>

          <div className="card p-0 overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-8 px-4 label-mono text-sm">NODE ID</th>
                  <th className="text-left py-8 px-4 label-mono text-sm">NAME</th>
                  <th className="text-left py-8 px-4 label-mono text-sm">STATUS</th>
                  <th className="text-left py-8 px-4 label-mono text-sm">LOCAL RISK</th>
                  <th className="text-left py-8 px-4 label-mono text-sm">LAST READING</th>
                </tr>
              </thead>
              <tbody>
                {MOCK_NODES.map((node) => {
                  const statusConfig = STATUS_CONFIG[node.status];
                  const riskColor = RISK_COLORS[node.localRisk];
                  return (
                    <tr
                      key={node.id}
                      className="border-b border-border hover:bg-raised transition-colors cursor-pointer"
                      onClick={() => setSelectedNode(node)}
                    >
                      <td className="py-12 px-4">
                        <span className="num">{node.id}</span>
                      </td>
                      <td className="py-12 px-4 text-body">{node.name}</td>
                      <td className="py-12 px-4">
                        <span
                          className="inline-flex items-center gap-2 px-6 py-2 rounded-full text-xs font-medium"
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
                      <td className="py-12 px-4">
                        <span
                          className="inline-flex items-center gap-2 px-6 py-2 rounded-full text-xs font-medium"
                          style={{
                            backgroundColor: riskColor + '1A',
                            border: `1px solid ${riskColor}33`,
                            color: riskColor,
                          }}
                        >
                          {node.localRisk.toUpperCase()}
                        </span>
                      </td>
                      <td className="py-12 px-4 text-muted text-sm">{node.lastReading}</td>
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
