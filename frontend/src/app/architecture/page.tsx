"use client";

import Link from "next/link";
import { ArchiveIcon, CubeIcon, MagicWandIcon, BoxIcon, LightningBoltIcon, CloudIcon, GlobeIcon, LockClosedIcon, GroupIcon, GearIcon, BarChartIcon, DrawingPinIcon, ExclamationTriangleIcon, ClockIcon } from "@radix-ui/react-icons";
import { COLORS } from "@/lib/design-system/tokens";

// Architecture components
interface ArchitectureItem {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  color: string;
}

const DATA_SOURCES: ArchitectureItem[] = [
  {
    id: "satellite",
    title: "Satellite Fire Data",
    description: "Historical and real-time fire detection from satellite imagery (FIRMS VIIRS)",
    icon: <GlobeIcon className="w-8 h-8" />,
    color: COLORS.info,
  },
  {
    id: "era5",
    title: "ERA5 Climate Data",
    description: "High-resolution climate reanalysis data from ECMWF for environmental conditions",
    icon: <CloudIcon className="w-8 h-8" />,
    color: COLORS.risk.moderate,
  },
  {
    id: "terrain",
    title: "Terrain Data",
    description: "Elevation, slope, aspect, and other geographic features",
    icon: <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
    </svg>,
    color: COLORS.primary,
  },
  {
    id: "edge-sensors",
    title: "Edge Sensors",
    description: "Distributed IoT nodes with TinyML for real-time environmental monitoring",
    icon: <CubeIcon className="w-8 h-8" />,
    color: COLORS.risk.low,
  },
];

const DATA_PROCESSING: ArchitectureItem[] = [
  {
    id: "feature-engineering",
    title: "Feature Engineering",
    description: "Temporal and spatial feature extraction from raw data sources",
    icon: <GearIcon className="w-8 h-8" />,
    color: COLORS.primary,
  },
  {
    id: "temporal",
    title: "Temporal Processing",
    description: "Time-series analysis and seasonal pattern extraction",
    icon: <ClockIcon className="w-8 h-8" />,
    color: COLORS.info,
  },
  {
    id: "spatial",
    title: "Spatial Processing",
    description: "Geographic information system (GIS) analysis and spatial indexing",
    icon: <DrawingPinIcon className="w-8 h-8" />,
    color: COLORS.risk.moderate,
  },
];

const AI_INTELLIGENCE: ArchitectureItem[] = [
  {
    id: "wildfire-model",
    title: "Wildfire Risk Model",
    description: "Machine learning model trained on historical fire data and environmental indicators",
    icon: <MagicWandIcon className="w-8 h-8" />,
    color: COLORS.risk.high,
  },
  {
    id: "explainability",
    title: "Explainability",
    description: "Model interpretation and feature contribution analysis for transparency",
    icon: <BarChartIcon className="w-8 h-8" />,
    color: COLORS.primary,
  },
  {
    id: "thresholding",
    title: "Thresholding",
    description: "Risk level classification based on calibrated thresholds",
    icon: <ExclamationTriangleIcon className="w-8 h-8" />,
    color: COLORS.risk.moderate,
  },
];

const PLATFORM_FEATURES: ArchitectureItem[] = [
  {
    id: "risk-maps",
    title: "Risk Maps",
    description: "Interactive geographic visualization of wildfire risk zones",
    icon: <DrawingPinIcon className="w-8 h-8" />,
    color: COLORS.info,
  },
  {
    id: "predictions",
    title: "Predictions",
    description: "AI-assisted wildfire risk estimation for specific locations and dates",
    icon: <MagicWandIcon className="w-8 h-8" />,
    color: COLORS.primary,
  },
  {
    id: "alerts",
    title: "Alerts",
    description: "Real-time notifications for high-risk conditions and events",
    icon: <ExclamationTriangleIcon className="w-8 h-8" />,
    color: COLORS.risk.high,
  },
  {
    id: "analytics",
    title: "Analytics",
    description: "Historical analysis and trend visualization of wildfire patterns",
    icon: <BarChartIcon className="w-8 h-8" />,
    color: COLORS.risk.moderate,
  },
];

const EDGE_INTELLIGENCE: ArchitectureItem[] = [
  {
    id: "esp32",
    title: "ESP32",
    description: "Low-power microcontroller platform with WiFi/Bluetooth connectivity",
    icon: <CubeIcon className="w-8 h-8" />,
    color: COLORS.risk.low,
  },
  {
    id: "tinyml",
    title: "TinyML",
    description: "Optimized machine learning models for edge deployment",
    icon: <MagicWandIcon className="w-8 h-8" />,
    color: COLORS.primary,
  },
  {
    id: "local-sensors",
    title: "Local Sensors",
    description: "Temperature, humidity, smoke, and environmental signal detection",
    icon: <ArchiveIcon className="w-8 h-8" />,
    color: COLORS.info,
  },
  {
    id: "edge-risk",
    title: "Immediate Local Risk",
    description: "Real-time risk assessment without cloud dependency",
    icon: <LockClosedIcon className="w-8 h-8" />,
    color: COLORS.risk.moderate,
  },
];

export default function ArchitecturePage() {
  return (
    <div className="page">
      {/* Page Header */}
      <div className="page-header">
        <h1 className="page-header-title">PURWASANKET ARCHITECTURE</h1>
        <p className="page-header-subtitle">
          Comprehensive system architecture combining edge intelligence, cloud computing, and AI for wildfire risk prediction.
        </p>
      </div>

      {/* Architecture Flow Diagram */}
      <section className="mb-24">
        <div className="card">
          <div className="text-center mb-16">
            <h2 className="section-title">SYSTEM ARCHITECTURE FLOW</h2>
            <p className="text-muted mt-4">
              From data sources to decision support
            </p>
          </div>

          <div className="relative">
            {/* Flow diagram */}
            <div className="flex flex-col items-center gap-0">
              {/* Data Sources */}
              <div className="flex flex-col md:flex-row gap-8 mb-12">
                {DATA_SOURCES.map((item) => (
                  <div key={item.id} className="text-center">
                    <div
                      className="w-20 h-20 mx-auto mb-4 rounded-lg flex items-center justify-center"
                      style={{ backgroundColor: item.color + '1A', border: `1px solid ${item.color}33` }}
                    >
                      <span style={{ color: item.color }}>{item.icon}</span>
                    </div>
                    <h3 className="text-sm font-medium">{item.title}</h3>
                    <p className="text-muted text-xs mt-2 max-w-40">{item.description}</p>
                  </div>
                ))}
              </div>

              <div className="w-0.5 h-12 bg-border" />
              <LightningBoltIcon className="w-6 h-6 text-primary" />
              <div className="w-0.5 h-12 bg-border" />

              {/* Data Processing */}
              <div className="flex flex-col md:flex-row gap-8 mb-12">
                {DATA_PROCESSING.map((item) => (
                  <div key={item.id} className="text-center">
                    <div
                      className="w-20 h-20 mx-auto mb-4 rounded-lg flex items-center justify-center"
                      style={{ backgroundColor: item.color + '1A', border: `1px solid ${item.color}33` }}
                    >
                      <span style={{ color: item.color }}>{item.icon}</span>
                    </div>
                    <h3 className="text-sm font-medium">{item.title}</h3>
                    <p className="text-muted text-xs mt-2 max-w-40">{item.description}</p>
                  </div>
                ))}
              </div>

              <div className="w-0.5 h-12 bg-border" />
              <LightningBoltIcon className="w-6 h-6 text-primary" />
              <div className="w-0.5 h-12 bg-border" />

              {/* AI Intelligence */}
              <div className="flex flex-col md:flex-row gap-8 mb-12">
                {AI_INTELLIGENCE.map((item) => (
                  <div key={item.id} className="text-center">
                    <div
                      className="w-20 h-20 mx-auto mb-4 rounded-lg flex items-center justify-center"
                      style={{ backgroundColor: item.color + '1A', border: `1px solid ${item.color}33` }}
                    >
                      <span style={{ color: item.color }}>{item.icon}</span>
                    </div>
                    <h3 className="text-sm font-medium">{item.title}</h3>
                    <p className="text-muted text-xs mt-2 max-w-40">{item.description}</p>
                  </div>
                ))}
              </div>

              <div className="w-0.5 h-12 bg-border" />
              <LightningBoltIcon className="w-6 h-6 text-primary" />
              <div className="w-0.5 h-12 bg-border" />

              {/* Platform */}
              <div className="flex flex-col md:flex-row gap-8 mb-12">
                {PLATFORM_FEATURES.map((item) => (
                  <div key={item.id} className="text-center">
                    <div
                      className="w-20 h-20 mx-auto mb-4 rounded-lg flex items-center justify-center"
                      style={{ backgroundColor: item.color + '1A', border: `1px solid ${item.color}33` }}
                    >
                      <span style={{ color: item.color }}>{item.icon}</span>
                    </div>
                    <h3 className="text-sm font-medium">{item.title}</h3>
                    <p className="text-muted text-xs mt-2 max-w-40">{item.description}</p>
                  </div>
                ))}
              </div>

              <div className="w-0.5 h-12 bg-border" />
              <LightningBoltIcon className="w-6 h-6 text-primary" />
              <div className="w-0.5 h-12 bg-border" />

              {/* Edge Intelligence */}
              <div className="flex flex-col md:flex-row gap-8">
                {EDGE_INTELLIGENCE.map((item) => (
                  <div key={item.id} className="text-center">
                    <div
                      className="w-20 h-20 mx-auto mb-4 rounded-lg flex items-center justify-center"
                      style={{ backgroundColor: item.color + '1A', border: `1px solid ${item.color}33` }}
                    >
                      <span style={{ color: item.color }}>{item.icon}</span>
                    </div>
                    <h3 className="text-sm font-medium">{item.title}</h3>
                    <p className="text-muted text-xs mt-2 max-w-40">{item.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Detailed Architecture Sections */}
      <section className="mb-24">
        <div className="section-header">
          <div className="section-header-left">
            <h2 className="section-title">DETAILED ARCHITECTURE</h2>
            <p className="text-muted mt-2">
              Component-by-component breakdown of the PurwaSanket system
            </p>
          </div>
        </div>

        {/* Data Sources */}
        <div className="card mb-16">
          <div className="flex items-center gap-8 mb-12">
            <ArchiveIcon className="w-8 h-8 text-primary" />
            <h3 className="section-title text-xl">DATA SOURCES</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
            {DATA_SOURCES.map((item) => (
              <div key={item.id} className="flex gap-12">
                <div
                  className="w-12 h-12 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: item.color + '1A', border: `1px solid ${item.color}33` }}
                >
                  <span style={{ color: item.color }}>{item.icon}</span>
                </div>
                <div>
                  <h4 className="card-heading">{item.title}</h4>
                  <p className="text-muted text-body mt-2">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Data Processing */}
        <div className="card mb-16">
          <div className="flex items-center gap-8 mb-12">
            <GearIcon className="w-8 h-8 text-primary" />
            <h3 className="section-title text-xl">DATA PROCESSING</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            {DATA_PROCESSING.map((item) => (
              <div key={item.id} className="flex gap-12">
                <div
                  className="w-12 h-12 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: item.color + '1A', border: `1px solid ${item.color}33` }}
                >
                  <span style={{ color: item.color }}>{item.icon}</span>
                </div>
                <div>
                  <h4 className="card-heading">{item.title}</h4>
                  <p className="text-muted text-body mt-2">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* AI Intelligence */}
        <div className="card mb-16">
          <div className="flex items-center gap-8 mb-12">
            <MagicWandIcon className="w-8 h-8 text-primary" />
            <h3 className="section-title text-xl">AI INTELLIGENCE</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            {AI_INTELLIGENCE.map((item) => (
              <div key={item.id} className="flex gap-12">
                <div
                  className="w-12 h-12 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: item.color + '1A', border: `1px solid ${item.color}33` }}
                >
                  <span style={{ color: item.color }}>{item.icon}</span>
                </div>
                <div>
                  <h4 className="card-heading">{item.title}</h4>
                  <p className="text-muted text-body mt-2">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Platform */}
        <div className="card mb-16">
          <div className="flex items-center gap-8 mb-12">
            <BoxIcon className="w-8 h-8 text-primary" />
            <h3 className="section-title text-xl">PLATFORM</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
            {PLATFORM_FEATURES.map((item) => (
              <div key={item.id} className="flex gap-12">
                <div
                  className="w-12 h-12 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: item.color + '1A', border: `1px solid ${item.color}33` }}
                >
                  <span style={{ color: item.color }}>{item.icon}</span>
                </div>
                <div>
                  <h4 className="card-heading">{item.title}</h4>
                  <p className="text-muted text-body mt-2">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Edge Intelligence */}
        <div className="card">
          <div className="flex items-center gap-8 mb-12">
            <CubeIcon className="w-8 h-8 text-primary" />
            <h3 className="section-title text-xl">EDGE INTELLIGENCE</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
            {EDGE_INTELLIGENCE.map((item) => (
              <div key={item.id} className="flex gap-12">
                <div
                  className="w-12 h-12 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: item.color + '1A', border: `1px solid ${item.color}33` }}
                >
                  <span style={{ color: item.color }}>{item.icon}</span>
                </div>
                <div>
                  <h4 className="card-heading">{item.title}</h4>
                  <p className="text-muted text-body mt-2">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Technology Stack */}
      <section className="mb-24">
        <div className="section-header">
          <div className="section-header-left">
            <h2 className="section-title">TECHNOLOGY STACK</h2>
            <p className="text-muted mt-2">
              Technologies powering the PurwaSanket platform
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-16">
          <div className="card">
            <h3 className="card-heading mb-12">Frontend</h3>
            <ul className="space-y-6">
              <li className="flex items-center gap-8">
                <span className="text-muted">•</span>
                <span className="text-body">Next.js 16 (React 19)</span>
              </li>
              <li className="flex items-center gap-8">
                <span className="text-muted">•</span>
                <span className="text-body">TypeScript</span>
              </li>
              <li className="flex items-center gap-8">
                <span className="text-muted">•</span>
                <span className="text-body">Tailwind CSS v4</span>
              </li>
              <li className="flex items-center gap-8">
                <span className="text-muted">•</span>
                <span className="text-body">MapLibre GL JS</span>
              </li>
              <li className="flex items-center gap-8">
                <span className="text-muted">•</span>
                <span className="text-body">Recharts</span>
              </li>
              <li className="flex items-center gap-8">
                <span className="text-muted">•</span>
                <span className="text-body">Radix UI Icons</span>
              </li>
            </ul>
          </div>

          <div className="card">
            <h3 className="card-heading mb-12">Backend</h3>
            <ul className="space-y-6">
              <li className="flex items-center gap-8">
                <span className="text-muted">•</span>
                <span className="text-body">FastAPI</span>
              </li>
              <li className="flex items-center gap-8">
                <span className="text-muted">•</span>
                <span className="text-body">Python 3.11</span>
              </li>
              <li className="flex items-center gap-8">
                <span className="text-muted">•</span>
                <span className="text-body">scikit-learn</span>
              </li>
              <li className="flex items-center gap-8">
                <span className="text-muted">•</span>
                <span className="text-body">pandas</span>
              </li>
              <li className="flex items-center gap-8">
                <span className="text-muted">•</span>
                <span className="text-body">numpy</span>
              </li>
              <li className="flex items-center gap-8">
                <span className="text-muted">•</span>
                <span className="text-body">joblib</span>
              </li>
            </ul>
          </div>

          <div className="card">
            <h3 className="card-heading mb-12">Edge</h3>
            <ul className="space-y-6">
              <li className="flex items-center gap-8">
                <span className="text-muted">•</span>
                <span className="text-body">ESP32</span>
              </li>
              <li className="flex items-center gap-8">
                <span className="text-muted">•</span>
                <span className="text-body">TensorFlow Lite for Microcontrollers</span>
              </li>
              <li className="flex items-center gap-8">
                <span className="text-muted">•</span>
                <span className="text-body">C++</span>
              </li>
              <li className="flex items-center gap-8">
                <span className="text-muted">•</span>
                <span className="text-body">WiFi/Bluetooth Connectivity</span>
              </li>
              <li className="flex items-center gap-8">
                <span className="text-muted">•</span>
                <span className="text-body">Environmental Sensors</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* System Benefits */}
      <section className="mb-24">
        <div className="section-header">
          <div className="section-header-left">
            <h2 className="section-title">SYSTEM BENEFITS</h2>
            <p className="text-muted mt-2">
              Why PurwaSanket stands out
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-16">
          <div className="card">
            <div className="w-12 h-12 mb-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <LightningBoltIcon className="w-6 h-6 text-primary" />
            </div>
            <h3 className="card-heading mb-4">Real-Time Intelligence</h3>
            <p className="text-muted text-body">
              Combines edge sensor data with cloud-based AI for immediate and comprehensive wildfire risk assessment.
            </p>
          </div>

          <div className="card">
            <div className="w-12 h-12 mb-8 rounded-lg bg-info/10 flex items-center justify-center">
              <LockClosedIcon className="w-6 h-6 text-info" />
            </div>
            <h3 className="card-heading mb-4">Explainable AI</h3>
            <p className="text-muted text-body">
              Transparent model decisions with feature contribution analysis and environmental signal explanations.
            </p>
          </div>

          <div className="card">
            <div className="w-12 h-12 mb-8 rounded-lg bg-risk-low/10 flex items-center justify-center">
              <GroupIcon className="w-6 h-6 text-risk-low" />
            </div>
            <h3 className="card-heading mb-4">Decision Support</h3>
            <p className="text-muted text-body">
              Actionable insights for forest departments and emergency response teams with clear risk prioritization.
            </p>
          </div>
        </div>
      </section>

      {/* Call to Action */}
      <section className="card border-primary/20 bg-primary/5 text-center py-20">
        <h2 className="section-title mb-8">READY TO DEPLOY?</h2>
        <p className="text-muted text-body-large max-w-2xl mx-auto mb-16">
          PurwaSanket provides a complete, production-ready wildfire intelligence platform 
          that can be deployed for government forest departments, emergency services, 
          and environmental monitoring agencies.
        </p>
        <div className="flex items-center justify-center gap-16">
          <Link href="/" className="px-16 py-10 bg-primary text-background font-medium rounded-md hover:bg-primary-soft transition-colors">
            RETURN TO OVERVIEW
          </Link>
          <Link href="/risk-map" className="px-16 py-10 bg-transparent border border-primary text-primary font-medium rounded-md hover:bg-primary/10 transition-colors">
            EXPLORE RISK MAP
          </Link>
        </div>
      </section>
    </div>
  );
}
