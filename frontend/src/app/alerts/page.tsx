"use client";

import { useState } from "react";
import Link from "next/link";
import { RiskIndicator } from "@/components/shared/RiskIndicator";
import { getRiskLevelConfig, COLORS } from "@/lib/design-system/tokens";
import { ChevronRightIcon, ExclamationTriangleIcon, ClockIcon, Cross2Icon, CheckCircledIcon, MagicWandIcon, DrawingPinIcon } from "@radix-ui/react-icons";

// Mock alert data
type AlertStatus = 'critical' | 'high' | 'moderate' | 'low' | 'resolved';

interface Alert {
  id: string;
  title: string;
  region: string;
  riskScore: number;
  status: AlertStatus;
  detectedAt: string;
  primarySignals: string[];
  resolvedAt?: string;
}

const MOCK_ALERTS: Alert[] = [
  {
    id: "alert-1",
    title: "Wildfire Risk Alert",
    region: "District A - Forest Reserve",
    riskScore: 87,
    status: 'critical',
    detectedAt: "12 minutes ago",
    primarySignals: [
      "Low recent rainfall",
      "Seasonal high-risk period",
      "High temperature",
    ],
  },
  {
    id: "alert-2",
    title: "Elevated Fire Risk",
    region: "District B - Agricultural Zone",
    riskScore: 72,
    status: 'high',
    detectedAt: "2 hours ago",
    primarySignals: [
      "Dry environmental conditions",
      "Low humidity",
      "Wind patterns",
    ],
  },
  {
    id: "alert-3",
    title: "Monitoring Advisory",
    region: "District C - Rural Area",
    riskScore: 58,
    status: 'moderate',
    detectedAt: "6 hours ago",
    primarySignals: [
      "Seasonal conditions",
      "Moderate dryness",
    ],
  },
  {
    id: "alert-4",
    title: "Resolved - Fire Risk",
    region: "District D - Urban Periphery",
    riskScore: 45,
    status: 'resolved',
    detectedAt: "1 day ago",
    resolvedAt: "4 hours ago",
    primarySignals: [
      "Temporary environmental factors",
    ],
  },
  {
    id: "alert-5",
    title: "Low Risk Monitoring",
    region: "District E - Protected Forest",
    riskScore: 28,
    status: 'low',
    detectedAt: "3 hours ago",
    primarySignals: [
      "Normal conditions",
    ],
  },
];

const STATUS_CONFIG: Record<AlertStatus, { label: string; color: string; bgColor: string; icon: React.ReactNode }> = {
  critical: {
    label: "CRITICAL",
    color: COLORS.risk.critical,
    bgColor: COLORS.riskBg.critical,
    icon: <ExclamationTriangleIcon className="w-4 h-4" />,
  },
  high: {
    label: "HIGH",
    color: COLORS.risk.high,
    bgColor: COLORS.riskBg.high,
    icon: <ExclamationTriangleIcon className="w-4 h-4" />,
  },
  moderate: {
    label: "MODERATE",
    color: COLORS.risk.moderate,
    bgColor: COLORS.riskBg.moderate,
    icon: <ExclamationTriangleIcon className="w-4 h-4" />,
  },
  low: {
    label: "LOW",
    color: COLORS.risk.low,
    bgColor: COLORS.riskBg.low,
    icon: <CheckCircledIcon className="w-4 h-4" />,
  },
  resolved: {
    label: "RESOLVED",
    color: COLORS.risk.low,
    bgColor: COLORS.riskBg.low,
    icon: <CheckCircledIcon className="w-4 h-4" />,
  },
};

export default function AlertsPage() {
  const [filter, setFilter] = useState<AlertStatus | 'all'>('all');

  const filteredAlerts = filter === 'all' 
    ? MOCK_ALERTS 
    : MOCK_ALERTS.filter(alert => alert.status === filter);

  const activeCount = MOCK_ALERTS.filter(a => a.status !== 'resolved').length;

  return (
    <div className="page">
      {/* Page Header */}
      <div className="page-header">
        <h1 className="page-header-title">ALERT INTELLIGENCE</h1>
        <p className="page-header-subtitle">
          Monitor locations requiring attention based on AI-assisted wildfire risk assessment.
        </p>
      </div>

      {/* Alert Summary */}
      <div className="mb-24">
        <div className="card">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-12">
              <div className="flex items-center gap-4">
                <ExclamationTriangleIcon className="w-6 h-6 text-risk-high" />
                <span className="label-mono text-sm">ACTIVE ALERTS</span>
              </div>
              <div className="num text-4xl">{activeCount}</div>
            </div>
            <Link href="/risk-map" className="flex items-center gap-2 text-primary hover:text-primary-soft transition-colors">
              <span className="text-sm font-medium">View Risk Map</span>
              <ChevronRightIcon className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>

      {/* Alert Filters */}
      <div className="mb-24">
        <div className="flex flex-wrap gap-4">
          {(['all', 'critical', 'high', 'moderate', 'low', 'resolved'] as const).map((f) => {
            const isActive = filter === f;
            const config = f === 'all' ? null : STATUS_CONFIG[f];
            return (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-12 py-6 rounded-md text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-primary text-background'
                    : 'bg-raised text-muted hover:text-foreground hover:bg-elevated-surface'
                }`}
                style={f !== 'all' && !isActive ? {
                  border: `1px solid ${config?.color + '33'}`,
                } : {}}
              >
                {f === 'all' ? 'ALL ALERTS' : config?.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Alerts List */}
      <div className="space-y-12">
        {filteredAlerts.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              <CheckCircledIcon className="w-8 h-8" />
            </div>
            <h3 className="empty-state-title">No alerts match your filter</h3>
            <p className="empty-state-description">
              {filter === 'all' 
                ? 'No active alerts at this time. All regions are within normal risk parameters.'
                : `No ${filter} alerts currently. Try a different filter.`}
            </p>
          </div>
        ) : (
          filteredAlerts.map((alert, index) => {
            const config = STATUS_CONFIG[alert.status];
            const riskConfig = getRiskLevelConfig(alert.riskScore);
            
            return (
              <div 
                key={alert.id}
                className={`alert-card ${alert.status !== 'resolved' ? 'border-l-4' : ''}`}
                style={alert.status !== 'resolved' ? {
                  borderLeftColor: config?.color,
                } : {}}
              >
                <div className="alert-card-header">
                  <div className="alert-card-severity">
                    <span
                      className="alert-card-severity-badge"
                      style={{
                        backgroundColor: config?.bgColor,
                        borderColor: config?.color + '33',
                        color: config?.color,
                      }}
                    >
                      {config?.icon}
                      {config?.label}
                    </span>
                    <span className="alert-card-time">
                      <ClockIcon className="w-3 h-3 inline mr-2" />
                      {alert.detectedAt}
                    </span>
                  </div>
                  {alert.resolvedAt && (
                    <span className="text-risk-low text-sm font-medium flex items-center gap-2">
                      <CheckCircledIcon className="w-4 h-4" />
                      Resolved {alert.resolvedAt}
                    </span>
                  )}
                </div>

                <h3 className="alert-card-title">{alert.title}</h3>
                <p className="alert-card-description">{alert.region}</p>

                <div className="flex items-center justify-between mt-12 pt-12 border-t border-border">
                  <div className="flex items-center gap-16">
                    <div className="alert-card-metrics">
                      <div className="alert-card-metric">
                        <span className="alert-card-metric-label">RISK PROBABILITY</span>
                        <span className="alert-card-metric-value">{alert.riskScore}%</span>
                      </div>
                    </div>
                    <RiskIndicator score={alert.riskScore} size="small" />
                  </div>
                  
                  <div className="flex gap-8">
                    <Link 
                      href={`/risk-map?location=${encodeURIComponent(alert.region)}`}
                      className="text-primary text-sm font-medium hover:text-primary-soft transition-colors flex items-center gap-2"
                    >
                      <DrawingPinIcon className="w-4 h-4" />
                      View Location
                    </Link>
                    <Link 
                      href={`/prediction?location=${encodeURIComponent(alert.region)}`}
                      className="text-muted text-sm font-medium hover:text-foreground transition-colors flex items-center gap-2"
                    >
                      <MagicWandIcon className="w-4 h-4" />
                      View Analysis
                    </Link>
                  </div>
                </div>

                <div className="mt-12 pt-12 border-t border-border">
                  <span className="label-mono text-sm mb-8 block">PRIMARY SIGNALS</span>
                  <ul className="space-y-4">
                    {alert.primarySignals.map((signal, i) => (
                      <li key={i} className="flex items-center gap-6 text-body">
                        <span className="w-4 h-4 rounded-full bg-muted/20 flex items-center justify-center text-muted text-xs">
                          {i + 1}
                        </span>
                        <span>{signal}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Alert Statistics */}
      {filteredAlerts.length > 0 && (
        <section className="mt-24 pt-16 border-t border-border">
          <div className="section-header">
            <div className="section-header-left">
              <h2 className="section-title">ALERT STATISTICS</h2>
              <p className="text-muted mt-2">Summary of current alert distribution</p>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-5 gap-8">
            <div className="card text-center">
              <div className="num text-3xl">{MOCK_ALERTS.filter(a => a.status === 'critical').length}</div>
              <span className="label-mono text-sm">CRITICAL</span>
            </div>
            <div className="card text-center">
              <div className="num text-3xl">{MOCK_ALERTS.filter(a => a.status === 'high').length}</div>
              <span className="label-mono text-sm">HIGH</span>
            </div>
            <div className="card text-center">
              <div className="num text-3xl">{MOCK_ALERTS.filter(a => a.status === 'moderate').length}</div>
              <span className="label-mono text-sm">MODERATE</span>
            </div>
            <div className="card text-center">
              <div className="num text-3xl">{MOCK_ALERTS.filter(a => a.status === 'low').length}</div>
              <span className="label-mono text-sm">LOW</span>
            </div>
            <div className="card text-center">
              <div className="num text-3xl">{MOCK_ALERTS.filter(a => a.status === 'resolved').length}</div>
              <span className="label-mono text-sm">RESOLVED</span>
            </div>
          </div>
        </section>
        )}
      </div>
  );
}
