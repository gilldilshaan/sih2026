"use client";

import Link from "next/link";
import { ArchiveIcon, CubeIcon, MagicWandIcon, BoxIcon, LightningBoltIcon, GlobeIcon, LockClosedIcon, GroupIcon, GearIcon, BarChartIcon, DrawingPinIcon, ExclamationTriangleIcon, ClockIcon } from "@radix-ui/react-icons";
import { COLORS } from "@/lib/design-system/tokens";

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
    icon: <GlobeIcon className="w-8 h-8" />,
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

const STAGE_LABELS = ["DATA SOURCES", "PROCESSING", "AI ENGINE", "PLATFORM", "EDGE NODES"] as const;

function FlowConnector() {
  return (
    <div className="flex flex-col items-center my-4">
      <div className="w-px h-8 bg-gradient-to-b from-transparent via-white/10 to-transparent" />
      <div className="w-7 h-7 rounded-full border border-white/10 bg-white/[0.04] flex items-center justify-center" style={{ boxShadow: "0 0 16px rgba(74,222,128,0.15)" }}>
        <LightningBoltIcon className="w-3.5 h-3.5 text-primary" />
      </div>
      <div className="w-px h-8 bg-gradient-to-b from-transparent via-white/10 to-transparent" />
    </div>
  );
}

function FlowStage({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center w-full">
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-white/[0.08] bg-white/[0.03] mb-5">
        <div className="w-1.5 h-1.5 rounded-full bg-primary" style={{ boxShadow: "0 0 6px rgba(74,222,128,0.5)" }} />
        <span className="label-mono text-[9px] tracking-[0.18em]">{label}</span>
      </div>
      {children}
    </div>
  );
}

export default function ArchitecturePage() {
  return (
    <div className="page">
      {/* Page Header */}
      <div className="page-header">
        <div className="eyebrow"><span className="dot dot-ok" />SYSTEM DESIGN</div>
        <h1 className="page-header-title">PURWASANKET ARCHITECTURE</h1>
        <p className="page-header-subtitle">
          Comprehensive system architecture combining edge intelligence, cloud computing, and AI for wildfire risk prediction.
        </p>
      </div>

      {/* Architecture Flow Diagram */}
      <section className="mb-24">
        <div className="card">
          <div className="text-center mb-12">
            <div className="eyebrow mx-auto"><span className="dot dot-ok" />PIPELINE</div>
            <h2 className="section-title">SYSTEM ARCHITECTURE FLOW</h2>
            <p className="text-muted mt-3 text-body">
              From data sources to decision support
            </p>
          </div>

          <div className="relative">
            <div className="flex flex-col items-center gap-0">
              {/* Data Sources */}
              <FlowStage label={STAGE_LABELS[0]}>
                <div className="flex flex-col md:flex-row gap-6 mb-2">
                  {DATA_SOURCES.map((item) => (
                    <div key={item.id} className="text-center w-44">
                      <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3 mx-auto mb-3 w-14 h-14 flex items-center justify-center" style={{ boxShadow: `0 0 18px ${item.color}18` }}>
                        <span style={{ color: item.color }}>{item.icon}</span>
                      </div>
                      <h3 className="text-sm font-medium text-foreground">{item.title}</h3>
                      <p className="text-muted text-xs mt-1.5 leading-relaxed">{item.description}</p>
                    </div>
                  ))}
                </div>
              </FlowStage>

              <FlowConnector />

              {/* Data Processing */}
              <FlowStage label={STAGE_LABELS[1]}>
                <div className="flex flex-col md:flex-row gap-6 mb-2">
                  {DATA_PROCESSING.map((item) => (
                    <div key={item.id} className="text-center w-44">
                      <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3 mx-auto mb-3 w-14 h-14 flex items-center justify-center" style={{ boxShadow: `0 0 18px ${item.color}18` }}>
                        <span style={{ color: item.color }}>{item.icon}</span>
                      </div>
                      <h3 className="text-sm font-medium text-foreground">{item.title}</h3>
                      <p className="text-muted text-xs mt-1.5 leading-relaxed">{item.description}</p>
                    </div>
                  ))}
                </div>
              </FlowStage>

              <FlowConnector />

              {/* AI Intelligence */}
              <FlowStage label={STAGE_LABELS[2]}>
                <div className="flex flex-col md:flex-row gap-6 mb-2">
                  {AI_INTELLIGENCE.map((item) => (
                    <div key={item.id} className="text-center w-44">
                      <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3 mx-auto mb-3 w-14 h-14 flex items-center justify-center" style={{ boxShadow: `0 0 18px ${item.color}18` }}>
                        <span style={{ color: item.color }}>{item.icon}</span>
                      </div>
                      <h3 className="text-sm font-medium text-foreground">{item.title}</h3>
                      <p className="text-muted text-xs mt-1.5 leading-relaxed">{item.description}</p>
                    </div>
                  ))}
                </div>
              </FlowStage>

              <FlowConnector />

              {/* Platform */}
              <FlowStage label={STAGE_LABELS[3]}>
                <div className="flex flex-col md:flex-row gap-6 mb-2">
                  {PLATFORM_FEATURES.map((item) => (
                    <div key={item.id} className="text-center w-44">
                      <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3 mx-auto mb-3 w-14 h-14 flex items-center justify-center" style={{ boxShadow: `0 0 18px ${item.color}18` }}>
                        <span style={{ color: item.color }}>{item.icon}</span>
                      </div>
                      <h3 className="text-sm font-medium text-foreground">{item.title}</h3>
                      <p className="text-muted text-xs mt-1.5 leading-relaxed">{item.description}</p>
                    </div>
                  ))}
                </div>
              </FlowStage>

              <FlowConnector />

              {/* Edge Intelligence */}
              <FlowStage label={STAGE_LABELS[4]}>
                <div className="flex flex-col md:flex-row gap-6">
                  {EDGE_INTELLIGENCE.map((item) => (
                    <div key={item.id} className="text-center w-44">
                      <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3 mx-auto mb-3 w-14 h-14 flex items-center justify-center" style={{ boxShadow: `0 0 18px ${item.color}18` }}>
                        <span style={{ color: item.color }}>{item.icon}</span>
                      </div>
                      <h3 className="text-sm font-medium text-foreground">{item.title}</h3>
                      <p className="text-muted text-xs mt-1.5 leading-relaxed">{item.description}</p>
                    </div>
                  ))}
                </div>
              </FlowStage>
            </div>
          </div>
        </div>
      </section>

      {/* Detailed Architecture Sections */}
      <section className="mb-24">
        <div className="section-header">
          <div className="section-header-left">
            <div className="eyebrow"><span className="dot dot-ok" />BREAKDOWN</div>
            <h2 className="section-title">DETAILED ARCHITECTURE</h2>
            <p className="text-muted mt-2">
              Component-by-component breakdown of the PurwaSanket system
            </p>
          </div>
        </div>

        {/* Data Sources */}
        <div className="card mb-6">
          <div className="flex items-center gap-4 mb-8">
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-2.5">
              <ArchiveIcon className="w-5 h-5 text-primary" />
            </div>
            <h3 className="card-heading">DATA SOURCES</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {DATA_SOURCES.map((item) => (
              <div key={item.id} className="flex gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 border border-white/[0.08] bg-white/[0.03]"
                >
                  <span style={{ color: item.color }}>{item.icon}</span>
                </div>
                <div>
                  <h4 className="card-heading text-sm">{item.title}</h4>
                  <p className="text-muted text-body mt-1.5 leading-relaxed">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Data Processing */}
        <div className="card mb-6">
          <div className="flex items-center gap-4 mb-8">
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-2.5">
              <GearIcon className="w-5 h-5 text-primary" />
            </div>
            <h3 className="card-heading">DATA PROCESSING</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {DATA_PROCESSING.map((item) => (
              <div key={item.id} className="flex gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 border border-white/[0.08] bg-white/[0.03]"
                >
                  <span style={{ color: item.color }}>{item.icon}</span>
                </div>
                <div>
                  <h4 className="card-heading text-sm">{item.title}</h4>
                  <p className="text-muted text-body mt-1.5 leading-relaxed">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* AI Intelligence */}
        <div className="card mb-6">
          <div className="flex items-center gap-4 mb-8">
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-2.5">
              <MagicWandIcon className="w-5 h-5 text-primary" />
            </div>
            <h3 className="card-heading">AI INTELLIGENCE</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {AI_INTELLIGENCE.map((item) => (
              <div key={item.id} className="flex gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 border border-white/[0.08] bg-white/[0.03]"
                >
                  <span style={{ color: item.color }}>{item.icon}</span>
                </div>
                <div>
                  <h4 className="card-heading text-sm">{item.title}</h4>
                  <p className="text-muted text-body mt-1.5 leading-relaxed">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Platform */}
        <div className="card mb-6">
          <div className="flex items-center gap-4 mb-8">
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-2.5">
              <BoxIcon className="w-5 h-5 text-primary" />
            </div>
            <h3 className="card-heading">PLATFORM</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {PLATFORM_FEATURES.map((item) => (
              <div key={item.id} className="flex gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 border border-white/[0.08] bg-white/[0.03]"
                >
                  <span style={{ color: item.color }}>{item.icon}</span>
                </div>
                <div>
                  <h4 className="card-heading text-sm">{item.title}</h4>
                  <p className="text-muted text-body mt-1.5 leading-relaxed">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Edge Intelligence */}
        <div className="card">
          <div className="flex items-center gap-4 mb-8">
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-2.5">
              <CubeIcon className="w-5 h-5 text-primary" />
            </div>
            <h3 className="card-heading">EDGE INTELLIGENCE</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {EDGE_INTELLIGENCE.map((item) => (
              <div key={item.id} className="flex gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 border border-white/[0.08] bg-white/[0.03]"
                >
                  <span style={{ color: item.color }}>{item.icon}</span>
                </div>
                <div>
                  <h4 className="card-heading text-sm">{item.title}</h4>
                  <p className="text-muted text-body mt-1.5 leading-relaxed">{item.description}</p>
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
            <div className="eyebrow"><span className="dot dot-ok" />TOOLS</div>
            <h2 className="section-title">TECHNOLOGY STACK</h2>
            <p className="text-muted mt-2">
              Technologies powering the PurwaSanket platform
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="card">
            <h3 className="card-heading mb-6">Frontend</h3>
            <div className="flex flex-wrap gap-2">
              {["Next.js 16 (React 19)", "TypeScript", "Tailwind CSS v4", "MapLibre GL JS", "Recharts", "Radix UI Icons"].map((tech) => (
                <span key={tech} className="chip">{tech}</span>
              ))}
            </div>
          </div>

          <div className="card">
            <h3 className="card-heading mb-6">Backend</h3>
            <div className="flex flex-wrap gap-2">
              {["FastAPI", "Python 3.11", "scikit-learn", "pandas", "numpy", "joblib"].map((tech) => (
                <span key={tech} className="chip">{tech}</span>
              ))}
            </div>
          </div>

          <div className="card">
            <h3 className="card-heading mb-6">Edge</h3>
            <div className="flex flex-wrap gap-2">
              {["ESP32", "TensorFlow Lite for Microcontrollers", "C++", "WiFi/Bluetooth Connectivity", "Environmental Sensors"].map((tech) => (
                <span key={tech} className="chip">{tech}</span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* System Benefits */}
      <section className="mb-24">
        <div className="section-header">
          <div className="section-header-left">
            <div className="eyebrow"><span className="dot dot-ok" />VALUE</div>
            <h2 className="section-title">SYSTEM BENEFITS</h2>
            <p className="text-muted mt-2">
              Why PurwaSanket stands out
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="card">
            <div className="w-11 h-11 mb-6 rounded-xl border border-white/[0.08] bg-white/[0.03] flex items-center justify-center" style={{ boxShadow: "0 0 18px rgba(74,222,128,0.12)" }}>
              <LightningBoltIcon className="w-5 h-5 text-primary" />
            </div>
            <h3 className="card-heading mb-3">Real-Time Intelligence</h3>
            <p className="text-muted text-body leading-relaxed">
              Combines edge sensor data with cloud-based AI for immediate and comprehensive wildfire risk assessment.
            </p>
          </div>

          <div className="card">
            <div className="w-11 h-11 mb-6 rounded-xl border border-white/[0.08] bg-white/[0.03] flex items-center justify-center" style={{ boxShadow: "0 0 18px rgba(59,130,246,0.12)" }}>
              <LockClosedIcon className="w-5 h-5 text-info" />
            </div>
            <h3 className="card-heading mb-3">Explainable AI</h3>
            <p className="text-muted text-body leading-relaxed">
              Transparent model decisions with feature contribution analysis and environmental signal explanations.
            </p>
          </div>

          <div className="card">
            <div className="w-11 h-11 mb-6 rounded-xl border border-white/[0.08] bg-white/[0.03] flex items-center justify-center" style={{ boxShadow: "0 0 18px rgba(16,185,129,0.12)" }}>
              <GroupIcon className="w-5 h-5 text-risk-low" />
            </div>
            <h3 className="card-heading mb-3">Decision Support</h3>
            <p className="text-muted text-body leading-relaxed">
              Actionable insights for forest departments and emergency response teams with clear risk prioritization.
            </p>
          </div>
        </div>
      </section>

      {/* Call to Action */}
      <section className="card text-center py-16" style={{ borderColor: "rgba(74,222,128,0.15)", boxShadow: "0 0 40px rgba(74,222,128,0.06), inset 0 1px 0 rgba(255,255,255,0.04)" }}>
        <div className="eyebrow mx-auto mb-6"><span className="dot dot-ok" />DEPLOY</div>
        <h2 className="section-title mb-6">READY TO DEPLOY?</h2>
        <p className="text-muted text-body-large max-w-2xl mx-auto mb-10 leading-relaxed">
          PurwaSanket provides a complete, production-ready wildfire intelligence platform
          that can be deployed for government forest departments, emergency services,
          and environmental monitoring agencies.
        </p>
        <div className="flex items-center justify-center gap-4">
          <Link href="/" className="btn btn-primary">RETURN TO OVERVIEW</Link>
          <Link href="/risk-map" className="btn btn-ghost">EXPLORE RISK MAP</Link>
        </div>
      </section>
    </div>
  );
}
