"use client";

import { useState, useCallback, useMemo, type CSSProperties } from "react";
import Link from "next/link";
import { RiskIndicator } from "@/components/shared/RiskIndicator";
import { getRiskLevelConfig, COLORS } from "@/lib/design-system/tokens";
import { ChevronRightIcon, Cross2Icon, LayersIcon, MagnifyingGlassIcon, CalendarIcon, ExclamationTriangleIcon, CubeIcon, MagicWandIcon, DrawingPinIcon } from "@radix-ui/react-icons";

// Mock data types
interface MapLayer {
  id: string;
  label: string;
  description: string;
  enabled: boolean;
  iconType: 'risk' | 'fire' | 'rainfall' | 'terrain' | 'sensor';
}

interface Location {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  riskScore: number;
  riskLevel: 'low' | 'moderate' | 'high' | 'critical';
  primarySignal: string;
}

interface SelectedLocation extends Location {
  temperature?: number;
  humidity?: number;
  rainfall?: number;
  lastUpdated?: string;
}

// Icon component for layer types
const LayerIcon = ({ type }: { type: MapLayer['iconType'] }) => {
  switch (type) {
    case 'risk':
      return <div className="w-4 h-4 rounded-sm bg-risk-high" />;
    case 'fire':
      return <ExclamationTriangleIcon className="w-4 h-4 text-risk-critical" />;
    case 'rainfall':
      return <div className="w-4 h-4 rounded-sm bg-info" />;
    case 'terrain':
      return (
        <svg className="w-4 h-4 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
        </svg>
      );
    case 'sensor':
      return <CubeIcon className="w-4 h-4 text-muted" />;
    default:
      return null;
  }
};

// Mock data
const MOCK_LAYERS: MapLayer[] = [
  { id: "risk", label: "Predicted Risk", description: "AI-predicted wildfire risk zones", enabled: true, iconType: "risk" },
  { id: "fires", label: "Historical Fires", description: "Historical fire event locations", enabled: true, iconType: "fire" },
  { id: "rainfall", label: "Rainfall", description: "Recent rainfall data", enabled: false, iconType: "rainfall" },
  { id: "terrain", label: "Terrain", description: "Elevation and terrain information", enabled: false, iconType: "terrain" },
  { id: "sensors", label: "Edge Sensors", description: "IoT sensor node locations", enabled: true, iconType: "sensor" },
];

const MOCK_LOCATIONS: Location[] = [
  { id: "loc-1", name: "District A - Forest", latitude: 23.35, longitude: 85.33, riskScore: 87, riskLevel: "critical", primarySignal: "Low rainfall over previous 30 days" },
  { id: "loc-2", name: "District B - Agricultural", latitude: 23.45, longitude: 85.43, riskScore: 67, riskLevel: "high", primarySignal: "High temperature and dry conditions" },
  { id: "loc-3", name: "District C - Urban", latitude: 23.25, longitude: 85.23, riskScore: 45, riskLevel: "moderate", primarySignal: "Seasonal high-risk period" },
  { id: "loc-4", name: "District D - Rural", latitude: 23.15, longitude: 85.13, riskScore: 25, riskLevel: "low", primarySignal: "Normal environmental conditions" },
];

type RiskKey = 'low' | 'moderate' | 'high' | 'critical';

const RISK_COLORS: Record<RiskKey, string> = {
  low: COLORS.risk.low,
  moderate: COLORS.risk.moderate,
  high: COLORS.risk.high,
  critical: COLORS.risk.critical,
};

const RISK_BG_COLORS: Record<RiskKey, string> = {
  low: COLORS.riskBg.low,
  moderate: COLORS.riskBg.moderate,
  high: COLORS.riskBg.high,
  critical: COLORS.riskBg.critical,
};

const LEGEND_TICKS: Record<RiskKey, string> = {
  critical: "≥ 85",
  high: "70 – 84",
  moderate: "42 – 69",
  low: "< 42",
};

const LEGEND_ORDER: RiskKey[] = ['critical', 'high', 'moderate', 'low'];

const VIEWS = ['map', 'satellite', 'terrain'] as const;

export default function RiskMapPage() {
  const [layers, setLayers] = useState<MapLayer[]>(MOCK_LAYERS);
  const [selectedLocation, setSelectedLocation] = useState<SelectedLocation | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [date, setDate] = useState<Date>(new Date());
  const [view, setView] = useState<"map" | "satellite" | "terrain">("map");

  const toggleLayer = useCallback((layerId: string) => {
    setLayers(prev => prev.map(layer =>
      layer.id === layerId ? { ...layer, enabled: !layer.enabled } : layer
    ));
  }, []);

  const selectLocation = useCallback((location: Location) => {
    setSelectedLocation({
      ...location,
      temperature: Math.floor(Math.random() * 40) + 15,
      humidity: Math.floor(Math.random() * 60) + 20,
      rainfall: Math.floor(Math.random() * 50),
      lastUpdated: new Date().toLocaleString(),
    });
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedLocation(null);
  }, []);

  const filteredLocations = useMemo(() => {
    if (!searchQuery) return MOCK_LOCATIONS;
    return MOCK_LOCATIONS.filter(loc =>
      loc.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      loc.id.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [searchQuery]);

  const riskConfig = useMemo(() => {
    if (!selectedLocation) return null;
    return getRiskLevelConfig(selectedLocation.riskScore);
  }, [selectedLocation]);

  const enabledCount = layers.filter(layer => layer.enabled).length;

  return (
    <div className="page">
      {/* Page Header */}
      <div className="page-header flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow">
            <span className="dot dot-high" />
            Geographic Intelligence
          </div>
          <h1 className="page-header-title">RISK MAP</h1>
          <p className="page-header-subtitle mt-4">
            Interactive geographic visualization of wildfire risk zones and environmental conditions
          </p>
        </div>
        <Link href="/prediction" className="btn btn-primary">
          <MagicWandIcon className="h-4 w-4" />
          <span>Run Prediction</span>
        </Link>
      </div>

      {/* Map Container with Controls */}
      <div className="mb-8 overflow-hidden rounded-2xl border border-hairline bg-white/[0.02] shadow-panel">
        {/* Map Toolbar - glass command bar */}
        <div className="border-b border-hairline bg-white/[0.02] p-2">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-hairline bg-glass p-2 shadow-panel backdrop-blur-xl">
            {/* Search */}
            <div className="relative min-w-[200px] flex-1">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="text"
                placeholder="Search location..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-hairline bg-transparent py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted transition-colors focus:border-primary/40 focus:outline-none"
              />
            </div>

            {/* Date Picker */}
            <div className="relative">
              <CalendarIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="date"
                value={date.toISOString().split('T')[0]}
                onChange={(e) => setDate(new Date(e.target.value))}
                className="rounded-xl border border-hairline bg-transparent py-2 pl-9 pr-3 text-sm text-foreground transition-colors focus:border-primary/40 focus:outline-none [color-scheme:dark]"
              />
            </div>

            {/* View Toggle - pill segmented control */}
            <div className="ml-auto flex items-center gap-1 rounded-full border border-hairline bg-white/[0.04] p-1">
              {VIEWS.map((v) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  aria-pressed={view === v}
                  className={`rounded-full border px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] transition-all duration-200 ${
                    view === v
                      ? 'border-primary/30 bg-primary/15 text-primary'
                      : 'border-transparent text-muted hover:text-foreground'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Map Area */}
        <div className="relative h-[600px] overflow-hidden bg-surface">
          {/* Premium placeholder backdrop */}
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute inset-0 bg-[linear-gradient(160deg,rgba(74,222,128,0.06)_0%,rgba(11,18,16,0)_45%,rgba(59,130,246,0.05)_100%)]" />
            <div className="absolute -left-20 -top-24 h-[28rem] w-[28rem] rounded-full bg-[radial-gradient(circle,rgba(74,222,128,0.10)_0%,transparent_65%)] blur-2xl" />
            <div className="absolute -right-24 top-1/4 h-[26rem] w-[26rem] rounded-full bg-[radial-gradient(circle,rgba(59,130,246,0.10)_0%,transparent_65%)] blur-2xl" />
            <div className="absolute bottom-0 left-1/3 h-[24rem] w-[24rem] rounded-full bg-[radial-gradient(circle,rgba(245,158,11,0.06)_0%,transparent_65%)] blur-2xl" />
            <div
              className="absolute inset-0 opacity-50"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(90deg, rgba(255,255,255,0.035) 0 1px, transparent 1px 52px), repeating-linear-gradient(0deg, rgba(255,255,255,0.035) 0 1px, transparent 1px 52px)",
              }}
            />
            <div className="absolute inset-7 rounded-[2.5rem] border border-dashed border-white/10" />
            <div className="absolute bottom-10 left-1/3 h-40 w-40 rounded-full border border-dashed border-white/10" />
            <div className="absolute right-16 top-16 h-56 w-56 rounded-full border border-dashed border-white/[0.06]" />
            <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-background/60 to-transparent" />
          </div>

          {/* Edge coordinate ticks */}
          <div className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 label-mono text-[9px] text-faint">
            23°N
          </div>
          <div className="pointer-events-none absolute bottom-4 right-1/2 translate-x-1/2 label-mono text-[9px] text-faint">
            85°E · 86°E
          </div>

          {/* Overlay grid pill */}
          <div className="ov-glass-pill left-1/2 top-5 -translate-x-1/2">
            <span className="dot dot-ok" />
            <span className="label-mono text-faint">SENTINEL GRID · 23.35°N 85.33°E</span>
          </div>

          {/* Map Layer Controls */}
          <div className="absolute left-4 top-4 z-10 w-56 max-w-[calc(100%-2rem)]">
            <div className="rounded-2xl border border-hairline bg-glass p-4 shadow-lg backdrop-blur-xl">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <LayersIcon className="h-4 w-4 text-muted" />
                  <span className="label-mono text-xs">Map Layers</span>
                </div>
                <span className="chip">{enabledCount} ON</span>
              </div>
              <div className="space-y-1">
                {layers.map((layer) => (
                  <button
                    key={layer.id}
                    onClick={() => toggleLayer(layer.id)}
                    aria-pressed={layer.enabled}
                    className={`flex w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left text-sm transition-all ${
                      layer.enabled
                        ? 'border-hairline-strong bg-white/[0.05] text-foreground hover:bg-white/[0.08]'
                        : 'border-transparent text-muted hover:bg-white/[0.03] hover:text-foreground'
                    }`}
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white/[0.03]">
                      <LayerIcon type={layer.iconType} />
                    </span>
                    <span className="flex-1">{layer.label}</span>
                    <span className={layer.enabled ? 'dot dot-ok' : 'dot dot-off'} />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Map Legend */}
          <div className="absolute bottom-4 right-4 z-10">
            <div className="rounded-2xl border border-hairline bg-glass p-4 shadow-lg backdrop-blur-xl">
              <div className="mb-3">
                <span className="label-mono text-xs">Risk Legend</span>
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {LEGEND_ORDER.map((level) => (
                  <div key={level} className="flex items-center gap-2.5">
                    <span
                      className="h-2.5 w-2.5 rounded-sm"
                      style={{ backgroundColor: RISK_COLORS[level], boxShadow: `0 0 8px ${RISK_COLORS[level]}66` }}
                    />
                    <span className="text-xs capitalize text-foreground-secondary">{level}</span>
                    <span className="ml-auto text-[10px] text-faint">{LEGEND_TICKS[level]}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Location Markers */}
          {filteredLocations.map((location) => {
            const riskLevel = location.riskLevel as RiskKey;
            const color = RISK_COLORS[riskLevel];
            const isSelected = selectedLocation?.id === location.id;

            return (
              <button
                key={location.id}
                onClick={() => selectLocation(location)}
                className="group absolute z-[5] -translate-x-1/2 -translate-y-1/2 cursor-pointer"
                style={{
                  left: `${((location.longitude - 85) / 0.5) * 100}%`,
                  top: `${((24 - location.latitude) / 1) * 100}%`,
                }}
              >
                {/* Selection halo */}
                {isSelected && (
                  <span
                    className="pointer-events-none absolute -inset-[7px] rotate-45 rounded-lg border-2 border-white/80 animate-pulse-slow"
                    style={{ boxShadow: '0 0 16px 2px rgba(74, 222, 128, 0.25)' }}
                  />
                )}

                {/* Pulse diamond for high/critical */}
                {(riskLevel === 'high' || riskLevel === 'critical') && (
                  <span
                    className="pointer-events-none absolute -inset-[6px] rotate-45 rounded-md animate-pulse-slow"
                    style={{
                      backgroundColor: `${color}40`,
                      boxShadow: `0 0 18px ${color}60`,
                    }}
                  />
                )}

                {/* Diamond marker */}
                <div
                  className="ov-map-tag"
                  style={{ '--tag-c': color } as CSSProperties}
                >
                  <span className="ov-map-tag-glyph">{location.riskScore}</span>
                </div>

                {/* Glass label */}
                <div className="absolute left-1/2 top-full mt-2 -translate-x-1/2 whitespace-nowrap rounded-full border border-hairline bg-glass px-2.5 py-1 text-[10px] font-medium text-foreground opacity-80 backdrop-blur-md transition-opacity group-hover:opacity-100">
                  {location.name}
                </div>
              </button>
            );
          })}

          {/* No Selection hint */}
          {!selectedLocation && (
            <div className="absolute bottom-4 left-1/2 z-10 -translate-x-1/2">
              <div className="flex items-center gap-2.5 rounded-full border border-hairline bg-glass px-4 py-2.5 shadow-lg backdrop-blur-xl">
                <DrawingPinIcon className="h-3.5 w-3.5 text-muted" />
                <span className="text-xs text-muted">Select a marker to inspect risk details</span>
              </div>
            </div>
          )}

          {/* Selected Location Drawer */}
          {selectedLocation && riskConfig && (
            <div className="absolute bottom-4 left-4 z-20 max-h-[calc(100%-2rem)] w-[310px] max-w-[calc(100%-2rem)] overflow-y-auto rounded-2xl border border-hairline bg-glass p-4 shadow-panel-hover backdrop-blur-xl">
              {/* Panel Header */}
              <div className="mb-1 flex items-start justify-between gap-3">
                <div>
                  <div className="label-mono mb-1 text-xs text-primary">LOCATION ANALYSIS</div>
                  <div className="text-base font-semibold leading-tight text-foreground">
                    {selectedLocation.name}
                  </div>
                  <div className="num mt-0.5 text-[11px] text-muted">
                    {selectedLocation.latitude.toFixed(2)}° N, {selectedLocation.longitude.toFixed(2)}° E
                  </div>
                </div>
                <button
                  onClick={clearSelection}
                  aria-label="Close location analysis"
                  className="rounded-full border border-hairline bg-white/[0.03] p-1.5 text-muted transition-all hover:bg-white/[0.08] hover:text-foreground"
                >
                  <Cross2Icon className="h-4 w-4" />
                </button>
              </div>

              {/* Risk Overview */}
              <div className="mt-3 rounded-2xl border border-hairline bg-white/[0.02] p-3">
                <div className="flex items-center gap-3">
                  <RiskIndicator score={selectedLocation.riskScore} size="medium" />
                  <div>
                    <div className="num text-2xl font-bold text-foreground">
                      {selectedLocation.riskScore}%
                    </div>
                    <div className="label-mono text-xs" style={{ color: riskConfig.color }}>
                      {riskConfig.shortLabel}
                    </div>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-3 divide-x divide-hairline rounded-xl border border-hairline bg-white/[0.02] text-center">
                  <div className="px-2 py-2">
                    <div className="label-mono mb-1 text-[9px]">THRESHOLD</div>
                    <div className="num text-sm font-bold text-foreground">42%</div>
                  </div>
                  <div className="px-2 py-2">
                    <div className="label-mono mb-1 text-[9px]">CURRENT</div>
                    <div className="num text-sm font-bold text-foreground">
                      {selectedLocation.riskScore}%
                    </div>
                  </div>
                  <div className="px-2 py-2">
                    <div className="label-mono mb-1 text-[9px]">STATUS</div>
                    <div className={`num text-sm font-bold ${
                      selectedLocation.riskScore >= 42 ? 'text-risk-high' : 'text-risk-low'
                    }`}>
                      {selectedLocation.riskScore >= 42 ? 'ABOVE' : 'BELOW'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Environmental Metrics */}
              <div className="mt-3 grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-hairline bg-white/[0.02] p-2.5 text-center">
                  <div className="mx-auto mb-1.5 flex h-7 w-7 items-center justify-center rounded-lg" style={{ backgroundColor: RISK_BG_COLORS.high }}>
                    <svg className="h-3.5 w-3.5 text-risk-high" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <div className="num text-base font-bold text-foreground">{selectedLocation.temperature}°C</div>
                  <div className="label-mono text-[9px]">TEMP</div>
                </div>

                <div className="rounded-xl border border-hairline bg-white/[0.02] p-2.5 text-center">
                  <div className="mx-auto mb-1.5 flex h-7 w-7 items-center justify-center rounded-lg bg-info-bg">
                    <svg className="h-3.5 w-3.5 text-info" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 5.636l1.414 1.414-1.414-1.414zM19.778 7.05A8.964 8.964 0 0121 12a8.964 8.964 0 01-1.222 4.95l-1.414-1.414A6.969 6.969 0 0019 16.5V7.5a1 1 0 00-.222-.778z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16.5 12a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zm0 0c0 1.605-1.005 2.99-2.481 3.75L11 15.222A6.969 6.969 0 0012 16.5V7.5a1 1 0 00-1.222-.778l-1.414 1.414A8.964 8.964 0 013 12a8.964 8.964 0 011.222-4.95l1.414 1.414z" />
                    </svg>
                  </div>
                  <div className="num text-base font-bold text-foreground">{selectedLocation.humidity}%</div>
                  <div className="label-mono text-[9px]">HUMIDITY</div>
                </div>

                <div className="rounded-xl border border-hairline bg-white/[0.02] p-2.5 text-center">
                  <div className="mx-auto mb-1.5 flex h-7 w-7 items-center justify-center rounded-lg" style={{ backgroundColor: RISK_BG_COLORS.low }}>
                    <svg className="h-3.5 w-3.5 text-risk-low" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <div className="num text-base font-bold text-foreground">{selectedLocation.rainfall}mm</div>
                  <div className="label-mono text-[9px]">RAINFALL</div>
                </div>
              </div>

              {/* Primary Indicators */}
              <div className="mt-3">
                <span className="label-mono mb-2 block text-xs">PRIMARY INDICATORS</span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'Low recent rainfall', dir: '↓', tone: RISK_BG_COLORS.low, color: COLORS.risk.low },
                    { label: 'Seasonal risk conditions', dir: '↑', tone: RISK_BG_COLORS.moderate, color: COLORS.risk.moderate },
                    { label: 'Dry environmental conditions', dir: '↑', tone: RISK_BG_COLORS.high, color: COLORS.risk.high },
                  ].map((indicator, i) => (
                    <div
                      key={i}
                      className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white/[0.03] px-2.5 py-1"
                    >
                      <span
                        className="flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold"
                        style={{ backgroundColor: indicator.tone, color: indicator.color }}
                      >
                        {indicator.dir}
                      </span>
                      <span className="text-[11px] text-foreground-secondary">{indicator.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Last updated */}
              <div className="mt-3 flex items-center justify-between border-t border-hairline pt-3">
                <span className="label-mono text-[10px]">LAST UPDATED</span>
                <span className="num text-[11px] text-muted">{selectedLocation.lastUpdated}</span>
              </div>

              {/* Action */}
              <Link
                href={`/prediction?lat=${selectedLocation.latitude}&lng=${selectedLocation.longitude}`}
                className="btn btn-primary mt-3 w-full"
              >
                <span>View Full Analysis</span>
                <ChevronRightIcon className="h-4 w-4" />
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}