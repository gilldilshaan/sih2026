"use client";

import { useState, useCallback, useMemo } from "react";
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

const RISK_COLORS: Record<'low' | 'moderate' | 'high' | 'critical', string> = {
  low: COLORS.risk.low,
  moderate: COLORS.risk.moderate,
  high: COLORS.risk.high,
  critical: COLORS.risk.critical,
};

const RISK_BG_COLORS: Record<'low' | 'moderate' | 'high' | 'critical', string> = {
  low: COLORS.riskBg.low,
  moderate: COLORS.riskBg.moderate,
  high: COLORS.riskBg.high,
  critical: COLORS.riskBg.critical,
};

// Get background color class for layer
const getLayerBgClass = (layerId: string, enabled: boolean) => {
  if (!enabled) return '';
  switch (layerId) {
    case 'risk': return 'bg-risk-high-bg';
    case 'fires': return 'bg-risk-critical-bg';
    default: return 'bg-primary/10';
  }
};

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

  return (
    <div className="page">
      {/* Page Header */}
      <div className="page-header">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="page-header-title">RISK MAP</h1>
            <p className="page-header-subtitle mt-4">
              Interactive geographic visualization of wildfire risk zones and environmental conditions
            </p>
          </div>
          <Link href="/prediction" className="btn btn-primary">
            <MagicWandIcon className="w-4 h-4" />
            <span>Run Prediction</span>
          </Link>
        </div>
      </div>

      {/* Map Container with Controls */}
      <div className="card p-0 mb-24">
        {/* Map Toolbar */}
        <div className="p-16 border-b border-border flex flex-wrap items-center justify-between gap-12">
          {/* Left Controls */}
          <div className="flex flex-wrap items-center gap-12">
            {/* Search */}
            <div className="relative">
              <MagnifyingGlassIcon className="absolute left-12 top-1/2 -translate-y-1/2 w-5 h-5 text-muted" />
              <input
                type="text"
                placeholder="Search location..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-64 pl-36 py-8 border border-border rounded-md bg-elevated-surface text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            {/* Date Picker */}
            <div className="relative">
              <CalendarIcon className="absolute left-12 top-1/2 -translate-y-1/2 w-5 h-5 text-muted" />
              <input
                type="date"
                value={date.toISOString().split('T')[0]}
                onChange={(e) => setDate(new Date(e.target.value))}
                className="pl-36 py-8 border border-border rounded-md bg-elevated-surface text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-4">
            <button
              onClick={() => setView("map")}
              className={`px-12 py-6 rounded-md text-sm font-medium transition-all ${
                view === "map"
                  ? "bg-primary text-background shadow-primary"
                  : "bg-raised text-muted hover:bg-elevated-surface hover:text-foreground"
              }`}
            >
              Map
            </button>
            <button
              onClick={() => setView("satellite")}
              className={`px-12 py-6 rounded-md text-sm font-medium transition-all ${
                view === "satellite"
                  ? "bg-primary text-background shadow-primary"
                  : "bg-raised text-muted hover:bg-elevated-surface hover:text-foreground"
              }`}
            >
              Satellite
            </button>
            <button
              onClick={() => setView("terrain")}
              className={`px-12 py-6 rounded-md text-sm font-medium transition-all ${
                view === "terrain"
                  ? "bg-primary text-background shadow-primary"
                  : "bg-raised text-muted hover:bg-elevated-surface hover:text-foreground"
              }`}
            >
              Terrain
            </button>
          </div>
        </div>

        {/* Map Area */}
        <div className="relative h-[600px] bg-gradient-to-br from-surface to-elevated-surface">
          {/* Map Placeholder - Professional design */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center">
              <div className="w-40 h-40 mx-auto mb-12 rounded-2xl border-2 border-dashed border-border/40 flex items-center justify-center bg-raised/50">
                <svg className="w-24 h-24 text-muted/60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                </svg>
              </div>
              <div className="space-y-4">
                <p className="text-muted text-body-large">Interactive Risk Map</p>
                <p className="text-muted/60 text-body">
                  Visualize wildfire risk zones, historical fires, and edge sensor locations
                </p>
              </div>
            </div>
          </div>

          {/* Map Layer Controls */}
          <div className="absolute top-20 left-20 z-10">
            <div className="card p-12 shadow-lg">
              <div className="flex items-center gap-8 mb-12">
                <LayersIcon className="w-5 h-5 text-muted" />
                <span className="label-mono text-sm">MAP LAYERS</span>
              </div>
              <div className="space-y-4">
                 {layers.map((layer) => (
                   <button
                     key={layer.id}
                     onClick={() => toggleLayer(layer.id)}
                     className={`w-full flex items-center gap-8 p-6 rounded-md text-left transition-all ${
                       layer.enabled
                         ? `${getLayerBgClass(layer.id, layer.enabled)} text-foreground`
                         : "text-muted hover:bg-raised"
                     }`}
                   >
                     <span className="flex items-center justify-center w-6 h-6 rounded-sm">
                       <LayerIcon type={layer.iconType} />
                     </span>
                    <span className="text-sm">{layer.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Map Legend */}
          <div className="absolute bottom-20 right-20 z-10">
            <div className="card p-12 shadow-lg">
              <div className="mb-12">
                <span className="label-mono text-sm">RISK LEGEND</span>
              </div>
              <div className="space-y-6">
                {Object.entries(RISK_COLORS).map(([level, color]) => (
                  <div key={level} className="flex items-center gap-8">
                    <div className="w-20 h-10 rounded-sm" style={{ backgroundColor: color }} />
                    <span className="text-sm capitalize">{level}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Location Markers */}
          {filteredLocations.map((location) => {
            const riskLevel = location.riskLevel as 'low' | 'moderate' | 'high' | 'critical';
            return (
              <button
                key={location.id}
                onClick={() => selectLocation(location)}
                className="absolute cursor-pointer group"
                style={{
                  left: `${((location.longitude - 85) / 0.5) * 100}%`,
                  top: `${((24 - location.latitude) / 1) * 100}%`,
                }}
              >
                {/* Marker */}
                <div className="relative transition-all group-hover:scale-110 group-hover:z-20">
                  {/* Risk indicator ring */}
                  <div
                    className="w-10 h-10 rounded-full border-2 border-background flex items-center justify-center"
                    style={{
                      backgroundColor: RISK_COLORS[riskLevel],
                      boxShadow: `0 0 16px ${RISK_COLORS[riskLevel]}40`,
                    }}
                  >
                    <span className="text-white text-[10px] font-bold">
                      {location.riskScore}%
                    </span>
                  </div>
                  
                  {/* Pulse effect for high/critical */}
                  {(riskLevel === 'high' || riskLevel === 'critical') && (
                    <div
                      className="absolute inset-0 rounded-full border-2 border-background animate-ping"
                      style={{
                        backgroundColor: RISK_COLORS[riskLevel],
                        opacity: 0.4,
                        animationDuration: "2s",
                      }}
                    />
                  )}
                </div>
                
                {/* Label */}
                <div className="absolute -bottom-20 left-1/2 -translate-x-1/2 whitespace-nowrap">
                  <div className="px-8 py-4 bg-background/90 backdrop-blur rounded-md border border-border/50">
                    <span className="text-[10px] font-medium text-foreground">{location.name}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Location Panel */}
      {selectedLocation && (
        <div className="mb-24">
          <div className="card p-0 shadow-lg">
            {/* Panel Header */}
            <div className="p-20 border-b border-border flex items-start justify-between">
              <div>
                <h2 className="section-title mb-2">LOCATION ANALYSIS</h2>
                <p className="text-muted text-body">
                  {selectedLocation.latitude.toFixed(2)}° N, {selectedLocation.longitude.toFixed(2)}° E
                </p>
              </div>
              <button onClick={clearSelection} className="p-2 rounded-md hover:bg-raised transition-colors text-muted hover:text-foreground">
                <Cross2Icon className="w-5 h-5" />
              </button>
            </div>

            {/* Panel Content */}
            <div className="p-20">
              {/* Risk Overview */}
              <div className="mb-20">
                <div className="flex items-center gap-16 mb-12">
                  <RiskIndicator score={selectedLocation.riskScore} size="large" showLabel />
                  <div>
                    <div className="section-title">{selectedLocation.riskScore}%</div>
                    <p className="text-muted text-sm mt-2">
                      {riskConfig?.label}
                    </p>
                  </div>
                </div>

                {/* Threshold */}
                <div className="flex items-center gap-16 p-12 bg-raised rounded-lg border border-border">
                  <div className="text-center">
                    <span className="label-mono text-[10px] mb-2 block">THRESHOLD</span>
                    <div className="num text-body-large">42%</div>
                  </div>
                  <div className="w-px h-16 bg-border" />
                  <div className="text-center">
                    <span className="label-mono text-[10px] mb-2 block">CURRENT</span>
                    <div className="num text-body-large">{selectedLocation.riskScore}%</div>
                  </div>
                  <div className="w-px h-16 bg-border" />
                  <div className="text-center">
                    <span className="label-mono text-[10px] mb-2 block">STATUS</span>
                    <span className={`text-body-large font-medium ${
                      selectedLocation.riskScore >= 42 ? "text-risk-high" : "text-risk-low"
                    }`}>
                      {selectedLocation.riskScore >= 42 ? "ABOVE" : "BELOW"}
                    </span>
                  </div>
                </div>

                <p className="text-muted text-sm mt-12">
                  {riskConfig?.description}
                </p>
              </div>

              {/* Environmental Metrics */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-16 mb-20">
                <div className="card p-12">
                  <div className="flex items-center gap-8 mb-8">
                    <div className="w-10 h-10 rounded-lg bg-risk-high-bg flex items-center justify-center">
                      <svg className="w-5 h-5 text-risk-high" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <span className="label-mono text-sm">TEMPERATURE</span>
                  </div>
                  <div className="num text-3xl">{selectedLocation.temperature}°C</div>
                </div>

                <div className="card p-12">
                  <div className="flex items-center gap-8 mb-8">
                    <div className="w-10 h-10 rounded-lg bg-info-bg flex items-center justify-center">
                      <svg className="w-5 h-5 text-info" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 5.636l1.414 1.414-1.414-1.414zM19.778 7.05A8.964 8.964 0 0121 12a8.964 8.964 0 01-1.222 4.95l-1.414-1.414A6.969 6.969 0 0019 16.5V7.5a1 1 0 00-.222-.778z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16.5 12a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zm0 0c0 1.605-1.005 2.99-2.481 3.75L11 15.222A6.969 6.969 0 0012 16.5V7.5a1 1 0 00-1.222-.778l-1.414 1.414A8.964 8.964 0 013 12a8.964 8.964 0 011.222-4.95l1.414 1.414z" />
                      </svg>
                    </div>
                    <span className="label-mono text-sm">HUMIDITY</span>
                  </div>
                  <div className="num text-3xl">{selectedLocation.humidity}%</div>
                </div>

                <div className="card p-12">
                  <div className="flex items-center gap-8 mb-8">
                    <div className="w-10 h-10 rounded-lg bg-risk-low-bg flex items-center justify-center">
                      <svg className="w-5 h-5 text-risk-low" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <span className="label-mono text-sm">RAINFALL</span>
                  </div>
                  <div className="num text-3xl">{selectedLocation.rainfall}mm</div>
                </div>
              </div>

              {/* Primary Indicators */}
              <div className="card p-12 mb-20">
                <span className="label-mono text-sm mb-12 block">PRIMARY INDICATORS</span>
                <div className="space-y-8">
                  <div className="flex items-center gap-12">
                    <div className="w-8 h-8 rounded-full bg-risk-low-bg flex items-center justify-center">
                      <span className="text-risk-low text-xs">↓</span>
                    </div>
                    <span className="text-body">Low recent rainfall</span>
                  </div>
                  <div className="flex items-center gap-12">
                    <div className="w-8 h-8 rounded-full bg-risk-moderate-bg flex items-center justify-center">
                      <span className="text-risk-moderate text-xs">↑</span>
                    </div>
                    <span className="text-body">Seasonal risk conditions</span>
                  </div>
                  <div className="flex items-center gap-12">
                    <div className="w-8 h-8 rounded-full bg-risk-high-bg flex items-center justify-center">
                      <span className="text-risk-high text-xs">↑</span>
                    </div>
                    <span className="text-body">Dry environmental conditions</span>
                  </div>
                </div>
              </div>

              {/* Action */}
              <div className="flex justify-end">
                <Link
                  href={`/prediction?lat=${selectedLocation.latitude}&lng=${selectedLocation.longitude}`}
                  className="btn btn-primary"
                >
                  <span>View Full Analysis</span>
                  <ChevronRightIcon className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* No Selection Message */}
      {!selectedLocation && (
        <div className="card text-center py-24">
          <div className="w-16 h-16 mx-auto mb-8 rounded-full border-2 border-dashed border-border flex items-center justify-center">
            <DrawingPinIcon className="w-8 h-8 text-muted" />
          </div>
          <h3 className="section-title mb-4">SELECT A LOCATION</h3>
          <p className="text-muted mb-8">
            Click on a marker to view detailed risk analysis
          </p>
          <p className="text-muted/60 text-sm">
            Or use the search bar to find a specific location
          </p>
        </div>
      )}
    </div>
  );
}
