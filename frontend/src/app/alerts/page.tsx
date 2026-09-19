"use client";

import { useState } from "react";
import Link from "next/link";
import { RiskIndicator } from "@/components/shared/RiskIndicator";
import { getRiskLevelConfig, COLORS } from "@/lib/design-system/tokens";
import { ChevronRightIcon, ExclamationTriangleIcon, ClockIcon, CheckCircledIcon, MagicWandIcon, DrawingPinIcon } from "@radix-ui/react-icons";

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

const FILTERS = ['all', 'critical', 'high', 'moderate', 'low', 'resolved'] as const;

const STAT_CELLS: { key: AlertStatus; label: string; dot: string; textColor: string }[] = [
  { key: 'critical', label: 'CRITICAL', dot: 'dot-crit', textColor: 'text-risk-critical' },
  { key: 'high', label: 'HIGH', dot: 'dot-high', textColor: 'text-risk-high' },
  { key: 'moderate', label: 'MODERATE', dot: 'dot-warn', textColor: 'text-risk-moderate' },
  { key: 'low', label: 'LOW', dot: 'dot-ok', textColor: 'text-risk-low' },
  { key: 'resolved', label: 'RESOLVED', dot: 'dot-off', textColor: 'text-faint' },
];

export default function AlertsPage() {
  const [filter, setFilter] = useState<AlertStatus | 'all'>('all');

  const filteredAlerts = filter === 'all' 
    ? MOCK_ALERTS 
    : MOCK_ALERTS.filter(alert => alert.status === filter);

  const activeCount = MOCK_ALERTS.filter(a => a.status !== 'resolved').length;
  const countBy = (status: AlertStatus) => MOCK_ALERTS.filter(a => a.status === status).length;

  return (
    <div className="page">
      {/* Page Header */}
      <div className="page-header">
        <div className="eyebrow">
          <span className="dot dot-ok" />
          Command Center
        </div>
        <h1 className="page-header-title">ALERT INTELLIGENCE</h1>
        <p className="page-header-subtitle">
          Monitor locations requiring attention based on AI-assisted wildfire risk assessment.
        </p>
      </div>

      {/* Alert Summary */}
      <div className="card mb-6 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-risk-high/20 bg-risk-high/10">
              <ExclamationTriangleIcon className="h-6 w-6 text-risk-high" />
            </div>
            <div>
              <p className="label-mono mb-1 text-xs">Active Alerts</p>
              <p className="num text-4xl font-bold tracking-tight text-foreground">{activeCount}</p>
            </div>
          </div>

          <div className="hidden items-center gap-5 sm:flex">
            <div className="flex flex-col gap-1">
              <span className="flex items-center gap-2 label-mono text-[10px]">
                <span className="dot dot-crit" />
                CRITICAL
              </span>
              <span className="num text-2xl font-bold text-risk-critical">{countBy('critical')}</span>
            </div>
            <span className="h-8 w-px bg-hairline" />
            <div className="flex flex-col gap-1">
              <span className="flex items-center gap-2 label-mono text-[10px]">
                <span className="dot dot-high" />
                HIGH
              </span>
              <span className="num text-2xl font-bold text-risk-high">{countBy('high')}</span>
            </div>
            <span className="h-8 w-px bg-hairline" />
            <div className="flex flex-col gap-1">
              <span className="flex items-center gap-2 label-mono text-[10px]">
                <span className="dot dot-warn" />
                MONITORING
              </span>
              <span className="num text-2xl font-bold text-risk-moderate">
                {countBy('moderate') + countBy('low')}
              </span>
            </div>
          </div>

          <Link href="/risk-map" className="btn btn-ghost">
            <DrawingPinIcon className="h-3.5 w-3.5" />
            <span>View Risk Map</span>
            <ChevronRightIcon className="h-3.5 w-3.5 opacity-70" />
          </Link>
        </div>
      </div>

      {/* Alert Filters */}
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-hairline bg-white/[0.02] p-1">
          {FILTERS.map((f) => {
            const isActive = filter === f;
            const config = f === 'all' ? null : STATUS_CONFIG[f];
            return (
              <button
                key={f}
                onClick={() => setFilter(f)}
                aria-pressed={isActive}
                className={`rounded-full border px-4 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] transition-all duration-200 ${
                  isActive
                    ? 'border-primary/30 bg-primary/15 text-primary'
                    : 'border-transparent text-muted hover:bg-white/[0.04] hover:text-foreground'
                }`}
              >
                {f === 'all' ? 'All' : config?.label}
              </button>
            );
          })}
        </div>
        <span className="chip">AI Score-Driven</span>
      </div>

      {/* Alerts List */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow">
            <span className="dot dot-warn" />
            Live Feed
          </div>
          <h2 className="text-xl font-semibold tracking-tight">ALERT STREAM</h2>
        </div>
        <span className="chip text-primary border-primary/30">
          {filteredAlerts.length} / {MOCK_ALERTS.length}
        </span>
      </div>

      <div className="space-y-3">
        {filteredAlerts.length === 0 ? (
          <div className="rounded-2xl border border-hairline bg-white/[0.02] px-6 py-16 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-hairline bg-white/[0.03]">
              <CheckCircledIcon className="h-7 w-7 text-muted/50" />
            </div>
            <h3 className="text-lg font-semibold text-foreground">No alerts match your filter</h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted">
              {filter === 'all' 
                ? 'No active alerts at this time. All regions are within normal risk parameters.'
                : `No ${filter} alerts currently. Try a different filter.`}
            </p>
          </div>
        ) : (
          filteredAlerts.map((alert) => {
            const config = STATUS_CONFIG[alert.status];
            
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
                      <ClockIcon className="mr-1.5 inline h-3 w-3" />
                      {alert.detectedAt}
                    </span>
                  </div>
                  {alert.resolvedAt && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-risk-low/30 bg-risk-low/10 px-2.5 py-1 text-[10px] font-medium text-risk-low">
                      <CheckCircledIcon className="h-3.5 w-3.5" />
                      Resolved {alert.resolvedAt}
                    </span>
                  )}
                </div>

                <h3 className="alert-card-title">{alert.title}</h3>
                <p className="alert-card-description">{alert.region}</p>

                {/* Primary Signals */}
                <div className="mb-4">
                  <span className="label-mono mb-2 block text-xs">Primary Signals</span>
                  <div className="flex flex-wrap gap-2">
                    {alert.primarySignals.map((signal, i) => (
                      <div
                        key={i}
                        className="inline-flex items-center gap-2 rounded-full border border-hairline bg-white/[0.02] py-1 pl-1 pr-3 transition-colors hover:border-hairline-strong"
                      >
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/[0.06] text-[10px] font-semibold text-muted">
                          {i + 1}
                        </span>
                        <span className="text-xs text-foreground-secondary">{signal}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Risk + Actions */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-hairline pt-4">
                  <div className="flex items-center gap-3">
                    <div className="flex flex-col gap-0.5">
                      <span className="label-mono text-xs">Risk Probability</span>
                      <span className="num text-xl font-bold" style={{ color: config?.color }}>
                        {alert.riskScore}%
                      </span>
                    </div>
                    <RiskIndicator score={alert.riskScore} size="small" />
                  </div>

                  <div className="flex items-center gap-2">
                    <Link 
                      href={`/risk-map?location=${encodeURIComponent(alert.region)}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white/[0.02] px-3 py-1.5 text-[11px] font-medium text-primary transition-all hover:border-primary/40 hover:bg-primary/10"
                    >
                      <DrawingPinIcon className="h-3.5 w-3.5" />
                      View Location
                    </Link>
                    <Link 
                      href={`/prediction?location=${encodeURIComponent(alert.region)}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white/[0.02] px-3 py-1.5 text-[11px] font-medium text-muted transition-all hover:border-hairline-strong hover:bg-white/[0.05] hover:text-foreground"
                    >
                      <MagicWandIcon className="h-3.5 w-3.5" />
                      View Analysis
                    </Link>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Alert Statistics */}
      {filteredAlerts.length > 0 && (
        <section className="mt-10 border-t border-hairline pt-8">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="eyebrow">
                <span className="dot dot-ok" />
                Distribution
              </div>
              <h2 className="text-xl font-semibold tracking-tight">ALERT STATISTICS</h2>
              <p className="mt-1 text-sm text-muted">Summary of current alert distribution</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            {STAT_CELLS.map((cell) => (
              <div
                key={cell.key}
                className="rounded-2xl border border-hairline bg-white/[0.02] p-4 text-center transition-all hover:-translate-y-0.5 hover:border-hairline-strong hover:bg-white/[0.03]"
              >
                <span className={`dot mx-auto mb-2 ${cell.dot}`} />
                <div className={`num text-3xl font-bold ${cell.textColor}`}>{countBy(cell.key)}</div>
                <span className="label-mono text-xs">{cell.label}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}