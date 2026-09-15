"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarIcon, DrawingPinIcon, ArrowUpIcon, ArrowDownIcon, BarChartIcon, ChevronRightIcon } from "@radix-ui/react-icons";
import { COLORS, CHART_COLORS } from "@/lib/design-system/tokens";

// Mock data types
interface FireEvent {
  id: string;
  date: string;
  region: string;
  severity: 'low' | 'moderate' | 'high' | 'critical';
  size: number; // in hectares
}

interface EnvironmentalData {
  date: string;
  rainfall: number;
  temperature: number;
  humidity: number;
  windSpeed: number;
}

interface RegionalRisk {
  region: string;
  riskScore: number;
  fireEvents: number;
}

// Mock data
const MOCK_FIRE_EVENTS: FireEvent[] = [
  { id: "fire-001", date: "2024-01-15", region: "District A", severity: "high", size: 45.2 },
  { id: "fire-002", date: "2024-02-20", region: "District B", severity: "critical", size: 89.7 },
  { id: "fire-003", date: "2024-03-10", region: "District C", severity: "moderate", size: 23.4 },
  { id: "fire-004", date: "2024-04-05", region: "District A", severity: "high", size: 67.8 },
  { id: "fire-005", date: "2024-05-18", region: "District D", severity: "low", size: 12.1 },
];

const MOCK_ENVIRONMENTAL_DATA: EnvironmentalData[] = [
  { date: "2024-01-01", rainfall: 12.5, temperature: 22.3, humidity: 65, windSpeed: 8.2 },
  { date: "2024-02-01", rainfall: 8.7, temperature: 24.1, humidity: 58, windSpeed: 9.5 },
  { date: "2024-03-01", rainfall: 5.2, temperature: 26.8, humidity: 52, windSpeed: 11.3 },
  { date: "2024-04-01", rainfall: 2.1, temperature: 28.4, humidity: 45, windSpeed: 12.7 },
  { date: "2024-05-01", rainfall: 0.0, temperature: 30.2, humidity: 38, windSpeed: 14.1 },
  { date: "2024-06-01", rainfall: 0.0, temperature: 31.8, humidity: 35, windSpeed: 15.3 },
];

const MOCK_REGIONAL_RISK: RegionalRisk[] = [
  { region: "District A - Forest", riskScore: 87, fireEvents: 12 },
  { region: "District B - Agricultural", riskScore: 78, fireEvents: 8 },
  { region: "District C - Urban", riskScore: 65, fireEvents: 5 },
  { region: "District D - Rural", riskScore: 45, fireEvents: 3 },
  { region: "District E - Protected", riskScore: 25, fireEvents: 1 },
];

const SEASONAL_DATA = [
  { month: "Jan", fireEvents: 3, avgRisk: 45 },
  { month: "Feb", fireEvents: 5, avgRisk: 52 },
  { month: "Mar", fireEvents: 8, avgRisk: 68 },
  { month: "Apr", fireEvents: 12, avgRisk: 75 },
  { month: "May", fireEvents: 15, avgRisk: 82 },
  { month: "Jun", fireEvents: 18, avgRisk: 88 },
  { month: "Jul", fireEvents: 22, avgRisk: 92 },
  { month: "Aug", fireEvents: 20, avgRisk: 89 },
  { month: "Sep", fireEvents: 15, avgRisk: 80 },
  { month: "Oct", fireEvents: 10, avgRisk: 65 },
  { month: "Nov", fireEvents: 6, avgRisk: 50 },
  { month: "Dec", fireEvents: 4, avgRisk: 42 },
];

const SEVERITY_COLORS: Record<'low' | 'moderate' | 'high' | 'critical', string> = {
  low: COLORS.risk.low,
  moderate: COLORS.risk.moderate,
  high: COLORS.risk.high,
  critical: COLORS.risk.critical,
};

// Simple line chart component
function LineChart({ data, height = 300 }: { data: { label: string; value: number }[]; height?: number }) {
  const maxValue = Math.max(...data.map(d => d.value), 100);
  
  return (
    <div className="w-full" style={{ height }}>
      <svg viewBox={`0 0 1000 ${height}`} className="w-full h-full">
        {/* Grid lines */}
        <defs>
          <pattern id="grid" width="100" height="50" patternUnits="userSpaceOnUse">
            <path d="M 100 0 L 0 0 0 50" fill="none" stroke="#24332D" strokeWidth="1" opacity="0.3" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" />
        
        {/* Chart line */}
        <polyline
          fill="none"
          stroke={CHART_COLORS[0]}
          strokeWidth="3"
          points={data.map((d, i) => {
            const x = (i / (data.length - 1)) * 950 + 25;
            const y = height - ((d.value / maxValue) * (height - 40)) - 20;
            return `${x},${y}`;
          }).join(" ")}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        
        {/* Data points */}
        {data.map((d, i) => {
          const x = (i / (data.length - 1)) * 950 + 25;
          const y = height - ((d.value / maxValue) * (height - 40)) - 20;
          return (
            <circle
              key={i}
              cx={x}
              cy={y}
              r="6"
              fill={CHART_COLORS[0]}
              stroke="#0B1210"
              strokeWidth="2"
            />
          );
        })}
        
        {/* X-axis labels */}
        {data.map((d, i) => {
          const x = (i / (data.length - 1)) * 950 + 25;
          return (
            <text
              key={`label-${i}`}
              x={x}
              y={height - 5}
              textAnchor="middle"
              className="text-xs fill-muted"
            >
              {d.label}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

// Bar chart component
function BarChart({ data, height = 300 }: { data: { label: string; value: number }[]; height?: number }) {
  const maxValue = Math.max(...data.map(d => d.value), 100);
  
  return (
    <div className="w-full" style={{ height }}>
      <svg viewBox={`0 0 1000 ${height}`} className="w-full h-full">
        {/* Grid lines */}
        <defs>
          <pattern id="grid" width="100" height="50" patternUnits="userSpaceOnUse">
            <path d="M 100 0 L 0 0 0 50" fill="none" stroke="#24332D" strokeWidth="1" opacity="0.3" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" />
        
        {/* Bars */}
        {data.map((d, i) => {
          const barWidth = 800 / data.length;
          const barHeight = (d.value / maxValue) * (height - 60);
          const x = 100 + i * barWidth;
          const y = height - barHeight - 40;
          
          return (
            <g key={i}>
              <rect
                x={x}
                y={y}
                width={barWidth - 10}
                height={barHeight}
                fill={CHART_COLORS[i % CHART_COLORS.length]}
                rx="4"
              />
              <text
                x={x + (barWidth - 10) / 2}
                y={y - 5}
                textAnchor="middle"
                className="text-xs fill-foreground"
              >
                {d.value}
              </text>
              <text
                x={x + (barWidth - 10) / 2}
                y={height - 20}
                textAnchor="middle"
                className="text-xs fill-muted"
                transform={`rotate(-45, ${x + (barWidth - 10) / 2}, ${height - 20})`}
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function AnalyticsPage() {
  const [dateRange, setDateRange] = useState<"1m" | "3m" | "6m" | "1y" | "all">("1y");
  const [region, setRegion] = useState("all");
  const [riskLevel, setRiskLevel] = useState("all");

  return (
    <div className="page">
      {/* Page Header */}
      <div className="page-header">
        <h1 className="page-header-title">ENVIRONMENTAL & FIRE ANALYTICS</h1>
        <p className="page-header-subtitle">
          Explore historical wildfire patterns and environmental indicators.
        </p>
      </div>

      {/* Filter Bar */}
      <div className="mb-24">
        <div className="card">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-12">
            <div className="space-y-4">
              <label className="label-mono text-sm">DATE RANGE</label>
              <select
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value as "1m" | "3m" | "6m" | "1y" | "all")}
                className="w-full p-10 border border-border rounded-md bg-elevated-surface text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
              >
                <option value="1m">Last 1 Month</option>
                <option value="3m">Last 3 Months</option>
                <option value="6m">Last 6 Months</option>
                <option value="1y">Last 1 Year</option>
                <option value="all">All Time</option>
              </select>
            </div>
            
            <div className="space-y-4">
              <label className="label-mono text-sm">REGION</label>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="w-full p-10 border border-border rounded-md bg-elevated-surface text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
              >
                <option value="all">All Regions</option>
                <option value="district-a">District A</option>
                <option value="district-b">District B</option>
                <option value="district-c">District C</option>
              </select>
            </div>
            
            <div className="space-y-4">
              <label className="label-mono text-sm">RISK LEVEL</label>
              <select
                value={riskLevel}
                onChange={(e) => setRiskLevel(e.target.value)}
                className="w-full p-10 border border-border rounded-md bg-elevated-surface text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
              >
                <option value="all">All Levels</option>
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="moderate">Moderate</option>
                <option value="low">Low</option>
              </select>
            </div>
            
            <div className="flex items-end">
              <button className="w-full p-10 bg-primary text-primary-text font-medium rounded-md hover:bg-primary-soft transition-colors">
                APPLY FILTERS
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Wildfire Activity Over Time */}
      <section className="mb-24">
        <div className="section-header">
          <div className="section-header-left">
            <h2 className="section-title">WILDFIRE ACTIVITY OVER TIME</h2>
            <p className="text-muted mt-2">
              Historical fire events compared with predicted risk averages
            </p>
          </div>
        </div>

        <div className="card">
          <div className="mb-16">
            <div className="flex items-center gap-16">
              <div className="flex items-center gap-4">
                <div className="w-4 h-4 rounded-full bg-risk-critical" />
                <span className="label-mono text-sm">OBSERVED FIRES</span>
              </div>
              <div className="flex items-center gap-4">
                <div className="w-4 h-4 rounded-full bg-primary" />
                <span className="label-mono text-sm">PREDICTED RISK AVERAGE</span>
              </div>
            </div>
          </div>
          
          <div className="h-80">
            <LineChart
              data={SEASONAL_DATA.map(d => ({ label: d.month, value: d.fireEvents }))}
              height={320}
            />
          </div>
        </div>
      </section>

      {/* Seasonality Analysis */}
      <section className="mb-24">
        <div className="section-header">
          <div className="section-header-left">
            <h2 className="section-title">SEASONALITY ANALYSIS</h2>
            <p className="text-muted mt-2">
              Monthly wildfire occurrence and average risk patterns
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-16">
          <div className="card">
            <h3 className="card-heading mb-12">MONTHLY FIRE OCCURRENCE</h3>
            <div className="h-64">
              <BarChart
                data={SEASONAL_DATA.map(d => ({ label: d.month, value: d.fireEvents }))}
                height={256}
              />
            </div>
          </div>
          
          <div className="card">
            <h3 className="card-heading mb-12">AVERAGE RISK BY MONTH</h3>
            <div className="h-64">
              <LineChart
                data={SEASONAL_DATA.map(d => ({ label: d.month, value: d.avgRisk }))}
                height={256}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Environmental Conditions */}
      <section className="mb-24">
        <div className="section-header">
          <div className="section-header-left">
            <h2 className="section-title">ENVIRONMENTAL CONDITIONS</h2>
            <p className="text-muted mt-2">
              Historical trends for key environmental indicators
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-16">
          <div className="card">
            <div className="flex items-center gap-8 mb-12">
              <div className="w-10 h-10 rounded-full bg-info-bg flex items-center justify-center">
                <svg className="w-5 h-5 text-info" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="card-heading">RAINFALL DISTRIBUTION</h3>
            </div>
            <div className="h-48">
              <LineChart
                data={MOCK_ENVIRONMENTAL_DATA.map((d, i) => ({ 
                  label: d.date.split('-')[1], 
                  value: d.rainfall 
                }))}
                height={192}
              />
            </div>
            <div className="mt-12 pt-12 border-t border-border">
              <div className="flex items-center gap-4">
                <ArrowDownIcon className="w-4 h-4 text-risk-low" />
                <span className="text-sm">Decreasing trend in recent months</span>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center gap-8 mb-12">
              <div className="w-10 h-10 rounded-full bg-risk-high-bg flex items-center justify-center">
                <svg className="w-5 h-5 text-risk-high" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="card-heading">TEMPERATURE TRENDS</h3>
            </div>
            <div className="h-48">
              <LineChart
                data={MOCK_ENVIRONMENTAL_DATA.map((d, i) => ({ 
                  label: d.date.split('-')[1], 
                  value: d.temperature 
                }))}
                height={192}
              />
            </div>
            <div className="mt-12 pt-12 border-t border-border">
              <div className="flex items-center gap-4">
                <ArrowUpIcon className="w-4 h-4 text-risk-high" />
                <span className="text-sm">Increasing trend in recent months</span>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center gap-8 mb-12">
              <div className="w-10 h-10 rounded-full bg-risk-moderate-bg flex items-center justify-center">
                <svg className="w-5 h-5 text-risk-moderate" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="card-heading">DRY SPELL DISTRIBUTION</h3>
            </div>
            <div className="h-48">
              <BarChart
                data={MOCK_ENVIRONMENTAL_DATA.map((d, i) => ({ 
                  label: d.date.split('-')[1], 
                  value: Math.round((30 - d.rainfall) * 1.5) // Simulated dry spell index
                }))}
                height={192}
              />
            </div>
            <div className="mt-12 pt-12 border-t border-border">
              <div className="flex items-center gap-4">
                <ArrowUpIcon className="w-4 h-4 text-risk-high" />
                <span className="text-sm">Increasing dry conditions</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Geographic Patterns */}
      <section className="mb-24">
        <div className="section-header">
          <div className="section-header-left">
            <h2 className="section-title">GEOGRAPHIC PATTERNS</h2>
            <p className="text-muted mt-2">
              Top high-risk regions based on historical data
            </p>
          </div>
          <Link href="/risk-map" className="flex items-center gap-2 text-primary hover:text-primary-soft transition-colors">
            <span className="text-sm font-medium">View Risk Map</span>
            <ChevronRightIcon className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-16">
          <div className="card">
            <h3 className="card-heading mb-12">TOP HIGH-RISK REGIONS</h3>
            <div className="space-y-8">
              {MOCK_REGIONAL_RISK
                .sort((a, b) => b.riskScore - a.riskScore)
                .map((region, index) => (
                  <div
                    key={region.region}
                    className="flex items-center gap-12 p-12 rounded-md hover:bg-raised transition-colors cursor-pointer"
                  >
                    <span className="num text-2xl font-bold">{index + 1}</span>
                    <div className="flex-1">
                      <div className="text-body font-medium">{region.region}</div>
                      <div className="text-muted text-sm">
                        Risk Score: {region.riskScore}% | Fire Events: {region.fireEvents}
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <RiskIndicator score={region.riskScore} size="small" />
                      <ChevronRightIcon className="w-4 h-4 text-muted" />
                    </div>
                  </div>
                ))}
            </div>
          </div>

          <div className="card">
            <h3 className="card-heading mb-12">RISK DISTRIBUTION</h3>
            <div className="h-64">
              <BarChart
                data={MOCK_REGIONAL_RISK.map(r => ({ 
                  label: r.region.split(' - ')[0], 
                  value: r.riskScore 
                }))}
                height={256}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Recent Fire Events Table */}
      <section className="mb-24">
        <div className="section-header">
          <div className="section-header-left">
            <h2 className="section-title">RECENT FIRE EVENTS</h2>
            <p className="text-muted mt-2">
              Historical wildfire incidents with severity classification
            </p>
          </div>
        </div>

        <div className="card p-0 overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left py-8 px-4 label-mono text-sm">DATE</th>
                <th className="text-left py-8 px-4 label-mono text-sm">REGION</th>
                <th className="text-left py-8 px-4 label-mono text-sm">SEVERITY</th>
                <th className="text-left py-8 px-4 label-mono text-sm">SIZE</th>
                <th className="text-left py-8 px-4 label-mono text-sm">EVENT ID</th>
              </tr>
            </thead>
            <tbody>
              {MOCK_FIRE_EVENTS
                .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                .map((event) => (
                  <tr key={event.id} className="border-b border-border hover:bg-raised transition-colors">
                    <td className="py-12 px-4 num">{event.date}</td>
                    <td className="py-12 px-4 text-body">{event.region}</td>
                    <td className="py-12 px-4">
                      <span
                        className="inline-flex items-center gap-2 px-6 py-2 rounded-full text-xs font-medium"
                        style={{
                          backgroundColor: SEVERITY_COLORS[event.severity] + '1A',
                          border: `1px solid ${SEVERITY_COLORS[event.severity]}33`,
                          color: SEVERITY_COLORS[event.severity],
                        }}
                      >
                        {event.severity.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-12 px-4 num">{event.size} ha</td>
                    <td className="py-12 px-4 num">{event.id}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
