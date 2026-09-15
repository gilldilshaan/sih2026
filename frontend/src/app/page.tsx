import { RiskIndicator } from "@/components/shared/RiskIndicator";
import { MetricCard } from "@/components/shared/MetricCard";
import { InsightCard } from "@/components/shared/InsightCard";
import { getRiskLevelConfig, RISK_LEVELS } from "@/lib/design-system/tokens";
import Link from "next/link";
import { ChevronRightIcon, GlobeIcon, MagicWandIcon, ExclamationTriangleIcon } from "@radix-ui/react-icons";

// Mock data for demonstration - will be replaced with real API data
const MOCK_METRICS = {
  highRiskAreas: 24,
  highRiskTrend: 8, // +8% from previous period
  activeAlerts: 7,
  averageRiskIndex: 42,
  observedFireEvents: 18,
  edgeNodesOnline: 12,
  totalEdgeNodes: 15,
};

const MOCK_PRIORITIES = [
  {
    rank: 1,
    region: "District A / Region",
    riskScore: 87,
    primarySignal: "Low rainfall over previous 30 days",
    href: "/risk-map",
  },
  {
    rank: 2,
    region: "District B / Forest Area",
    riskScore: 78,
    primarySignal: "High temperature and dry conditions",
    href: "/risk-map",
  },
  {
    rank: 3,
    region: "District C / Agricultural Zone",
    riskScore: 65,
    primarySignal: "Seasonal high-risk period",
    href: "/risk-map",
  },
];

const MOCK_ENVIRONMENTAL_SIGNALS = [
  { label: "Recent Rainfall", value: 85, max: 100 },
  { label: "Seasonality", value: 72, max: 100 },
  { label: "Temperature", value: 68, max: 100 },
  { label: "Terrain", value: 45, max: 100 },
];

export default function OverviewPage() {
  return (
    <div className="page">
      {/* Page Header */}
      <div className="page-header">
        <h1 className="page-header-title">WILDFIRE INTELLIGENCE COMMAND CENTER</h1>
        <p className="page-header-subtitle">
          Monitor environmental conditions, identify high-risk areas, and access AI-assisted wildfire risk insights.
        </p>
      </div>

      {/* System Status Bar */}
      <div className="mb-24">
        <div className="card">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-12">
              <div className="flex items-center gap-4">
                <span className="system-status-dot" />
                <span className="system-status-text">SYSTEM OPERATIONAL</span>
              </div>
              <div className="flex items-center gap-4">
                <span className="label-mono text-sm">LAST DATA UPDATE</span>
                <span className="num text-sm">2 minutes ago</span>
              </div>
            </div>
            <div className="flex items-center gap-8">
              <Link href="/risk-map" className="flex items-center gap-2 text-primary hover:text-primary-soft transition-colors">
                <GlobeIcon className="w-4 h-4" />
                <span className="text-sm font-medium">View Risk Map</span>
              </Link>
              <Link href="/prediction" className="flex items-center gap-2 text-primary hover:text-primary-soft transition-colors">
                <MagicWandIcon className="w-4 h-4" />
                <span className="text-sm font-medium">Run Prediction</span>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Overview Metrics Grid */}
      <section className="mb-24">
        <h2 className="section-title mb-16">Current Overview</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-16">
          <MetricCard
            value={MOCK_METRICS.highRiskAreas}
            label="HIGH-RISK AREAS"
            trend={MOCK_METRICS.highRiskTrend}
            trendPositive={true}
            unit=""
          />
          <MetricCard
            value={MOCK_METRICS.activeAlerts}
            label="ACTIVE ALERTS"
            unit=""
          />
          <MetricCard
            value={MOCK_METRICS.averageRiskIndex}
            label="AVERAGE RISK INDEX"
            subtitle={getRiskLevelConfig(MOCK_METRICS.averageRiskIndex).shortLabel}
            unit="%"
          />
          <MetricCard
            value={MOCK_METRICS.observedFireEvents}
            label="OBSERVED FIRE EVENTS"
            unit=""
          />
          <MetricCard
            value={MOCK_METRICS.edgeNodesOnline}
            label="EDGE NODES ONLINE"
            subtitle={`${MOCK_METRICS.edgeNodesOnline} / ${MOCK_METRICS.totalEdgeNodes}`}
            unit=""
          />
        </div>
      </section>

      {/* Main Map Section */}
      <section className="mb-24">
        <div className="card p-0 overflow-hidden">
          <div className="h-[600px] bg-elevated-surface relative">
            {/* Map placeholder - will be replaced with actual map component */}
            <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-surface to-elevated-surface">
              <div className="text-center">
                <div className="w-24 h-24 mx-auto mb-8 rounded-full border-2 border-dashed border-border flex items-center justify-center">
                  <MapIcon className="w-12 h-12 text-muted" />
                </div>
                <p className="text-muted text-body">Interactive Risk Map</p>
                <p className="text-faint text-meta mt-2">Visualize wildfire risk zones, historical fires, and edge sensor locations</p>
                <Link href="/risk-map" className="inline-flex items-center gap-2 mt-8 px-6 py-2 bg-primary text-background font-medium rounded-md hover:bg-primary-soft transition-colors">
                  <MapIcon className="w-4 h-4" />
                  <span>Open Full Map</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Current Priorities Section */}
      <section className="mb-24">
        <div className="section-header">
          <div className="section-header-left">
            <h2 className="section-title">CURRENT PRIORITIES</h2>
            <p className="text-muted mt-2">Areas requiring immediate attention based on AI risk assessment</p>
          </div>
          <Link href="/alerts" className="flex items-center gap-2 text-primary hover:text-primary-soft transition-colors">
            <span className="text-sm font-medium">View All Alerts</span>
            <ChevronRightIcon className="w-4 h-4" />
          </Link>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-16">
          {MOCK_PRIORITIES.map((priority, index) => (
            <div key={index} className="card">
              <div className="flex items-start justify-between mb-8">
                <RiskIndicator score={priority.riskScore} size="medium" />
                <span className="label-mono text-sm">PRIORITY #{priority.rank}</span>
              </div>
              <h3 className="card-heading mb-4">{priority.region}</h3>
              <p className="text-muted text-body mb-8">
                Risk Score: <span className="num text-body-large">{priority.riskScore}%</span>
              </p>
              <div className="flex items-center justify-between">
                <span className="text-muted text-sm">{priority.primarySignal}</span>
                <Link href={priority.href} className="text-primary text-sm font-medium hover:text-primary-soft transition-colors">
                  View Analysis
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Environmental Signals Section */}
      <section className="mb-24">
        <div className="section-header">
          <div className="section-header-left">
            <h2 className="section-title">ENVIRONMENTAL SIGNALS</h2>
            <p className="text-muted mt-2">Model Feature Contribution</p>
          </div>
        </div>
        
        <div className="card">
          <div className="space-y-6">
            {MOCK_ENVIRONMENTAL_SIGNALS.map((signal, index) => (
              <div key={index} className="flex items-center gap-8">
                <span className="label-mono w-48 text-left">{signal.label}</span>
                <div className="flex-1 h-8 bg-raised rounded-md overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all duration-500"
                    style={{ width: `${signal.value}%` }}
                  />
                </div>
                <span className="num w-12 text-right">{signal.value}%</span>
              </div>
            ))}
          </div>
          <p className="text-muted text-meta mt-8">
            These indicators describe patterns associated with the model's prediction and should not be interpreted as direct causal relationships.
          </p>
        </div>
      </section>

      {/* Quick Actions Section */}
      <section className="mb-24">
        <h2 className="section-title mb-16">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-16">
          <Link href="/risk-map" className="card group hover:border-primary transition-colors">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-risk-low-bg flex items-center justify-center group-hover:bg-risk-low transition-colors">
                <GlobeIcon className="w-6 h-6 text-risk-low" />
              </div>
              <div>
                <h3 className="card-heading">View Risk Map</h3>
                <p className="text-muted text-body mt-2">Explore geographic wildfire risk distribution</p>
              </div>
            </div>
          </Link>
          
          <Link href="/prediction" className="card group hover:border-primary transition-colors">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-info-bg flex items-center justify-center group-hover:bg-info transition-colors">
                <MagicWandIcon className="w-6 h-6 text-info" />
              </div>
              <div>
                <h3 className="card-heading">Run AI Prediction</h3>
                <p className="text-muted text-body mt-2">Generate wildfire risk estimate for a location</p>
              </div>
            </div>
          </Link>
          
          <Link href="/alerts" className="card group hover:border-primary transition-colors">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-risk-high-bg flex items-center justify-center group-hover:bg-risk-high transition-colors">
                <ExclamationTriangleIcon className="w-6 h-6 text-risk-high" />
              </div>
              <div>
                <h3 className="card-heading">View Alerts</h3>
                <p className="text-muted text-body mt-2">Monitor active wildfire risk alerts</p>
              </div>
            </div>
          </Link>
        </div>
      </section>
    </div>
  );
}
