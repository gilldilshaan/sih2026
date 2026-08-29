import Link from "next/link";
import HazardMap from "@/components/dashboard/HazardMap";
import { mockApi } from "@/lib/api/mock";

// ============================================================================
// SECTION 01: LIVE SYSTEM VISUALIZATION - PRIMARY HERO ELEMENT
// This is the operational architecture diagram that looks like a real system
// ============================================================================
async function LiveSystemVisualization() {
  const status = await mockApi.network.status();
  const lastSync = new Date(status.timestamp);
  
  // Get latest telemetry for display
  const readings = await mockApi.telemetry.latest();

  return (
    <div className="w-full max-w-5xl mx-auto mt-12">
      {/* Operational architecture diagram - looks like a real system */}
      <div className="relative">
        {/* Central vertical spine */}
        <div className="absolute left-1/2 top-0 bottom-0 w-px -translate-x-1/2 bg-gradient-to-b from-transparent via-primary/40 to-transparent" />
        
        {/* Sensor signals on the left */}
        <div className="grid grid-cols-2 gap-x-8 gap-y-4 pr-4">
          {/* Water Level */}
          <div className="flex items-center gap-3">
            <div className="h-3 w-3 rounded-full bg-blue-400 animate-pulse" />
            <span className="label-mono text-xs">WATER LEVEL</span>
            <span className="ml-auto num text-sm font-medium">
              {readings.find(r => r.water_level !== null)?.water_level?.toFixed(1) ?? '—'} cm
            </span>
          </div>
          
          {/* Rainfall */}
          <div className="flex items-center gap-3">
            <div className="h-3 w-3 rounded-full bg-blue-500 animate-pulse" />
            <span className="label-mono text-xs">RAINFALL</span>
            <span className="ml-auto num text-sm font-medium">
              {readings.find(r => r.rainfall !== null)?.rainfall?.toFixed(1) ?? '—'} mm/h
            </span>
          </div>
          
          {/* PM2.5 */}
          <div className="flex items-center gap-3">
            <div className="h-3 w-3 rounded-full bg-gray-300 animate-pulse" />
            <span className="label-mono text-xs">PM2.5</span>
            <span className="ml-auto num text-sm font-medium">
              {readings.find(r => r.air_quality !== null)?.air_quality ?? '—'} μg/m³
            </span>
          </div>
          
          {/* Temperature */}
          <div className="flex items-center gap-3">
            <div className="h-3 w-3 rounded-full bg-amber-400 animate-pulse" />
            <span className="label-mono text-xs">TEMPERATURE</span>
            <span className="ml-auto num text-sm font-medium">
              {readings.find(r => r.temperature !== null)?.temperature?.toFixed(1) ?? '—'} °C
            </span>
          </div>
        </div>
        
        {/* System nodes - connected by thin lines */}
        <div className="mt-12 grid grid-cols-5 gap-8 text-center">
          {/* EDGE NODE */}
          <div className="flex flex-col items-center gap-3 group cursor-default">
            <div className="h-20 w-20 rounded-lg border border-primary/40 bg-panel/60 flex items-center justify-center ring-2 ring-primary/20 group-hover:ring-primary/40 transition-all duration-200">
              <svg className="h-10 w-10 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <rect x={4} y={4} width={16} height={16} rx={2} strokeWidth={1.5} />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4" />
              </svg>
            </div>
            <span className="label-mono text-xs tracking-widest text-faint">EDGE NODE</span>
          </div>
          
          {/* EDGE AI */}
          <div className="flex flex-col items-center gap-3 group cursor-default">
            <div className="h-20 w-20 rounded-lg border border-primary/40 bg-panel/60 flex items-center justify-center ring-2 ring-primary/40 group-hover:ring-primary/60 transition-all duration-200">
              <svg className="h-10 w-10 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <span className="label-mono text-xs tracking-widest text-faint">EDGE AI</span>
          </div>
          
          {/* RISK DETECTION */}
          <div className="flex flex-col items-center gap-3 group cursor-default">
            <div className="h-20 w-20 rounded-lg border border-warn/40 bg-panel/60 flex items-center justify-center ring-2 ring-warn/20 group-hover:ring-warn/40 transition-all duration-200">
              <svg className="h-10 w-10 text-warn" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
              </svg>
            </div>
            <span className="label-mono text-xs tracking-widest text-faint">RISK DETECTION</span>
          </div>
          
          {/* CENTRAL INTELLIGENCE */}
          <div className="flex flex-col items-center gap-3 group cursor-default">
            <div className="h-20 w-20 rounded-lg border border-primary/40 bg-panel/60 flex items-center justify-center ring-2 ring-primary/20 group-hover:ring-primary/40 transition-all duration-200">
              <svg className="h-10 w-10 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <rect x={3} y={3} width={18} height={18} rx={2} strokeWidth={1.5} />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6M9 12a3 3 0 01-3-3V6a3 3 0 016 0v3a3 3 0 01-3 3z" />
              </svg>
            </div>
            <span className="label-mono text-xs tracking-widest text-faint">CENTRAL INTELLIGENCE</span>
          </div>
          
          {/* ALERTS */}
          <div className="flex flex-col items-center gap-3 group cursor-default">
            <div className="h-20 w-20 rounded-lg border border-crit/40 bg-panel/60 flex items-center justify-center ring-2 ring-crit/20 group-hover:ring-crit/40 transition-all duration-200">
              <svg className="h-10 w-10 text-crit" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
              </svg>
            </div>
            <span className="label-mono text-xs tracking-widest text-faint">ALERTS</span>
          </div>
        </div>
        
        {/* Connector lines between nodes */}
        <div className="absolute left-[10%] top-1/2 h-px -translate-y-1/2 bg-gradient-to-r from-transparent via-primary/60 to-transparent animate-pulse-slow" />
        <div className="absolute left-[30%] top-1/2 h-px -translate-y-1/2 bg-gradient-to-r from-transparent via-primary/60 to-transparent animate-pulse-slow" />
        <div className="absolute left-[50%] top-1/2 h-px -translate-y-1/2 bg-gradient-to-r from-transparent via-primary/60 to-transparent animate-pulse-slow" />
        <div className="absolute left-[70%] top-1/2 h-px -translate-y-1/2 bg-gradient-to-r from-transparent via-primary/60 to-transparent animate-pulse-slow" />
        <div className="absolute left-[90%] top-1/2 h-px -translate-y-1/2 bg-gradient-to-r from-transparent via-primary/60 to-transparent animate-pulse-slow" />
        
        {/* Risk score display in center */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-panel/80 border border-primary/30 rounded-lg px-4 py-2 backdrop-blur-sm">
          <span className="num text-lg font-semibold">0.87</span>
          <span className="sg-popup-sev ml-2" style={{color: '#fb923c'}}>HIGH</span>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// SECTION 01: HERO SECTION - STRONG ASYMMETRIC LAYOUT
// ============================================================================
async function HeroSection() {
  const status = await mockApi.network.status();
  const lastSync = new Date(status.timestamp);

  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-16">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        {/* LEFT: Hero content */}
        <div className="text-center lg:text-left">
          <p className="label-mono text-sm tracking-widest text-faint">ENVIRONMENTAL INTELLIGENCE NETWORK / SIH 2026</p>
          
          <h1 className="mt-6 text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl leading-tight">
            DETECT ENVIRONMENTAL RISK<br />BEFORE IT BECOMES<br />A DISASTER.
          </h1>
          
          <p className="mt-8 text-lg leading-relaxed text-muted max-w-lg mx-auto lg:mx-0">
            SentinelGrid combines distributed environmental sensing, edge intelligence and real-time decision support to detect emerging hazards before they escalate into emergencies.
          </p>
          
          <div className="mt-10 flex flex-wrap justify-center lg:justify-start gap-4">
            <Link href="/dashboard" className="btn btn-primary px-6 py-3 text-base">
              Open Command Center →
            </Link>
            <Link href="/nodes" className="btn btn-ghost px-6 py-3 text-base">
              Explore Field Nodes →
            </Link>
          </div>
        </div>
        
        {/* RIGHT: Live system visualization */}
        <div className="panel rounded-xl p-6 border-2 border-primary/20">
          <LiveSystemVisualization />
        </div>
      </div>
      
      {/* Live system status strip - looks like telemetry */}
      <div className="panel flex flex-wrap items-center gap-x-6 gap-y-2 px-6 py-4 text-sm mt-12 justify-center">
        <div className="flex items-center gap-2">
          <span className="label-mono text-faint">SYSTEM STATUS</span>
          <span className="chip">
            <span className="dot dot-ok" aria-hidden="true" />
            OPERATIONAL
          </span>
        </div>
        
        <div className="hidden h-4 w-px bg-border sm:block" />
        
        <div className="flex items-center gap-2">
          <span className="label-mono text-faint">FIELD NODES</span>
          <span className="num font-medium">{status.online_nodes}/{status.node_count}</span>
          <span className="label-mono text-faint">ONLINE</span>
        </div>
        
        <div className="hidden h-4 w-px bg-border sm:block" />
        
        <div className="flex items-center gap-2">
          <span className="label-mono text-faint">EDGE INFERENCE</span>
          <span className="chip">ACTIVE</span>
        </div>
        
        <div className="hidden h-4 w-px bg-border sm:block" />
        
        <div className="flex items-center gap-2">
          <span className="label-mono text-faint">DATA STREAM</span>
          <span className="chip">CONNECTED</span>
        </div>
        
        <div className="hidden h-4 w-px bg-border sm:block" />
        
        <div className="flex items-center gap-2">
          <span className="label-mono text-faint">ACTIVE ALERTS</span>
          <span className="num font-medium">{status.active_alerts}</span>
        </div>
        
        <div className="hidden h-4 w-px bg-border sm:block" />
        
        <div className="flex items-center gap-2">
          <span className="label-mono text-faint">LAST UPDATE</span>
          <span className="chip">{lastSync.toLocaleTimeString()}</span>
        </div>
      </div>
    </section>
  );
}

// ============================================================================
// SECTION 02: THE NETWORK - CLEAN ARCHITECTURE FLOW
// ============================================================================
function TheNetworkSection() {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-16">
      <div className="text-center">
        <p className="label-mono text-sm tracking-widest text-faint">FROM FIELD SIGNALS TO EARLY ACTION</p>
        <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
          The SentinelGrid Intelligence Pipeline
        </h2>
        <p className="mt-4 text-lg leading-relaxed text-muted max-w-2xl mx-auto">
          A connected system that transforms raw environmental signals into actionable intelligence.
        </p>
      </div>
      
      <div className="mt-16 relative">
        {/* Vertical connector spine */}
        <div className="absolute left-1/2 top-0 bottom-0 w-px -translate-x-1/2 bg-gradient-to-b from-transparent via-primary/30 to-transparent" />
        
        {/* Process steps */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-8">
          {/* 01 SENSE */}
          <div className="text-center">
            <div className="h-24 w-24 mx-auto rounded-lg border border-border bg-panel flex items-center justify-center">
              <svg className="h-12 w-12 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 3v5h5" />
              </svg>
            </div>
            <div className="mt-6">
              <span className="label-mono text-faint">01</span>
              <h3 className="mt-2 text-lg font-medium">SENSE</h3>
              <p className="mt-3 text-sm text-muted">Environmental sensors continuously capture conditions.</p>
              <div className="mt-3 space-y-1.5 text-left">
                <div className="flex items-center gap-2 text-xs"><div className="h-1.5 w-1.5 rounded-full bg-blue-400" />Water</div>
                <div className="flex items-center gap-2 text-xs"><div className="h-1.5 w-1.5 rounded-full bg-blue-500" />Rainfall</div>
                <div className="flex items-center gap-2 text-xs"><div className="h-1.5 w-1.5 rounded-full bg-amber-400" />Temperature</div>
                <div className="flex items-center gap-2 text-xs"><div className="h-1.5 w-1.5 rounded-full bg-gray-300" />PM2.5</div>
                <div className="flex items-center gap-2 text-xs"><div className="h-1.5 w-1.5 rounded-full bg-orange-400" />Smoke</div>
                <div className="flex items-center gap-2 text-xs"><div className="h-1.5 w-1.5 rounded-full bg-green-400" />Soil</div>
                <div className="flex items-center gap-2 text-xs"><div className="h-1.5 w-1.5 rounded-full bg-blue-600" />Vibration</div>
              </div>
            </div>
          </div>
          
          {/* 02 PROCESS */}
          <div className="text-center">
            <div className="h-24 w-24 mx-auto rounded-lg border border-border bg-panel flex items-center justify-center">
              <svg className="h-12 w-12 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <rect x={4} y={4} width={16} height={16} rx={2} strokeWidth={1.5} />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4" />
              </svg>
            </div>
            <div className="mt-6">
              <span className="label-mono text-faint">02</span>
              <h3 className="mt-2 text-lg font-medium">PROCESS</h3>
              <p className="mt-3 text-sm text-muted">Local preprocessing removes noise, handles missing readings and derives meaningful signals.</p>
            </div>
          </div>
          
          {/* 03 DETECT */}
          <div className="text-center">
            <div className="h-24 w-24 mx-auto rounded-lg border border-border bg-panel flex items-center justify-center">
              <svg className="h-12 w-12 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <div className="mt-6">
              <span className="label-mono text-faint">03</span>
              <h3 className="mt-2 text-lg font-medium">DETECT</h3>
              <p className="mt-3 text-sm text-muted">Edge ML identifies anomalies and estimates hazard risk locally.</p>
            </div>
          </div>
          
          {/* 04 REASON */}
          <div className="text-center">
            <div className="h-24 w-24 mx-auto rounded-lg border border-border bg-panel flex items-center justify-center">
              <svg className="h-12 w-12 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 4h6v6H9V4zM9 14h6v6H9v-6z" />
              </svg>
            </div>
            <div className="mt-6">
              <span className="label-mono text-faint">04</span>
              <h3 className="mt-2 text-lg font-medium">REASON</h3>
              <p className="mt-3 text-sm text-muted">Significant events can be enriched with contextual AI reasoning.</p>
            </div>
          </div>
          
          {/* 05 ACT */}
          <div className="text-center">
            <div className="h-24 w-24 mx-auto rounded-lg border border-border bg-panel flex items-center justify-center">
              <svg className="h-12 w-12 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
              </svg>
            </div>
            <div className="mt-6">
              <span className="label-mono text-faint">05</span>
              <h3 className="mt-2 text-lg font-medium">ACT</h3>
              <p className="mt-3 text-sm text-muted">Prioritized alerts reach operators and communities.</p>
            </div>
          </div>
        </div>
        
        {/* Connector arrows */}
        <div className="absolute left-0 top-1/2 -translate-y-1/2 w-full h-px">
          <div className="absolute left-[10%] top-1/2 w-[20%] h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent" />
          <div className="absolute left-[40%] top-1/2 w-[20%] h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent" />
          <div className="absolute left-[70%] top-1/2 w-[20%] h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent" />
        </div>
      </div>
    </section>
  );
}

// ============================================================================
// SECTION 03: EDGE-FIRST INTELLIGENCE - COMPARISON FLOW
// ============================================================================
function EdgeFirstSection() {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-16">
      <div className="text-center">
        <p className="label-mono text-sm tracking-widest text-faint">INTELLIGENCE AT THE EDGE</p>
        <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
          Why Edge Computing Matters for Environmental Monitoring
        </h2>
        <p className="mt-4 text-lg leading-relaxed text-muted max-w-3xl mx-auto">
          Critical environmental decisions do not depend on continuous cloud connectivity. SentinelGrid processes data locally for immediate response, then enhances with cloud-based reasoning when available.
        </p>
      </div>
      
      <div className="mt-16 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        {/* TRADITIONAL */}
        <div>
          <h3 className="text-lg font-medium mb-6">TRADITIONAL</h3>
          <div className="space-y-6">
            <div className="flex items-center gap-4">
              <div className="h-3 w-3 rounded-full bg-blue-400" />
              <span className="label-mono text-xs">SENSOR</span>
            </div>
            <div className="ml-7"><div className="h-px bg-border" /></div>
            <div className="flex items-center gap-4">
              <div className="h-3 w-3 rounded-full bg-muted" />
              <span className="label-mono text-xs">NETWORK</span>
            </div>
            <div className="ml-7"><div className="h-px bg-border" /></div>
            <div className="flex items-center gap-4">
              <div className="h-3 w-3 rounded-full bg-muted" />
              <span className="label-mono text-xs">CLOUD</span>
            </div>
            <div className="ml-7"><div className="h-px bg-border" /></div>
            <div className="flex items-center gap-4">
              <div className="h-3 w-3 rounded-full bg-muted" />
              <span className="label-mono text-xs">PROCESS</span>
            </div>
            <div className="ml-7"><div className="h-px bg-border" /></div>
            <div className="flex items-center gap-4">
              <div className="h-3 w-3 rounded-full bg-muted" />
              <span className="label-mono text-xs">DECISION</span>
            </div>
          </div>
        </div>
        
        {/* SENTINELGRID */}
        <div>
          <h3 className="text-lg font-medium mb-6">SENTINELGRID</h3>
          <div className="space-y-6">
            <div className="flex items-center gap-4">
              <div className="h-3 w-3 rounded-full bg-blue-400" />
              <span className="label-mono text-xs">SENSOR</span>
            </div>
            <div className="ml-7"><div className="h-px bg-gradient-to-r from-transparent via-primary/60 to-transparent" /></div>
            <div className="flex items-center gap-4">
              <div className="h-3 w-3 rounded-full bg-primary" />
              <span className="label-mono text-xs">EDGE PROCESSING</span>
            </div>
            <div className="ml-7"><div className="h-px bg-gradient-to-r from-transparent via-primary/60 to-transparent" /></div>
            <div className="flex items-center gap-4">
              <div className="h-3 w-3 rounded-full bg-primary" />
              <span className="label-mono text-xs">EDGE ML</span>
            </div>
            <div className="ml-7"><div className="h-px bg-gradient-to-r from-transparent via-primary/60 to-transparent" /></div>
            <div className="flex items-center gap-4">
              <div className="h-3 w-3 rounded-full bg-primary" />
              <span className="label-mono text-xs">LOCAL RISK</span>
            </div>
            <div className="ml-7"><div className="h-px bg-gradient-to-r from-transparent via-primary/60 to-transparent" /></div>
            <div className="flex items-center gap-4">
              <div className="h-3 w-3 rounded-full bg-crit" />
              <span className="label-mono text-xs">ALERT</span>
            </div>
          </div>
        </div>
      </div>
      
      <div className="mt-12 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
        <div className="panel p-4">
          <p className="label-mono text-xs text-faint">LOW LATENCY</p>
        </div>
        <div className="panel p-4">
          <p className="label-mono text-xs text-faint">OFFLINE RESILIENCE</p>
        </div>
        <div className="panel p-4">
          <p className="label-mono text-xs text-faint">LOW BANDWIDTH</p>
        </div>
        <div className="panel p-4">
          <p className="label-mono text-xs text-faint">LOCAL DECISION</p>
        </div>
      </div>
      
      <p className="mt-8 text-center text-sm text-muted max-w-2xl mx-auto">
        Critical monitoring continues even when connectivity is lost. Decisions happen where the environment is measured.
      </p>
    </section>
  );
}

// ============================================================================
// SECTION 04: MULTI-HAZARD INTELLIGENCE - CLEAN MATRIX
// ============================================================================
function MultiHazardSection() {
  const hazards = [
    { name: "FLOOD", signals: ["Water level", "Rainfall", "Discharge"] },
    { name: "FOREST FIRE", signals: ["Smoke", "Temperature", "Humidity"] },
    { name: "AIR QUALITY", signals: ["PM2.5", "PM10", "Gas"] },
    { name: "LANDSLIDE", signals: ["Soil moisture", "Rainfall", "Vibration"] },
    { name: "EXTREME HEAT", signals: ["Temperature", "Humidity", "Heat index"] },
    { name: "INDUSTRIAL EVENT", signals: ["Gas", "Temperature", "Pressure"] },
  ];

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-16">
      <div className="text-center">
        <p className="label-mono text-sm tracking-widest text-faint">ONE NETWORK. MULTIPLE HAZARDS.</p>
        <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
          Multi-Hazard Intelligence Matrix
        </h2>
        <p className="mt-4 text-lg leading-relaxed text-muted max-w-2xl mx-auto">
          Each hazard type uses specific sensor signals for accurate detection and response.
        </p>
      </div>
      
      <div className="mt-12 grid grid-cols-2 md:grid-cols-3 gap-x-8 gap-y-6">
        {hazards.map((hazard) => (
          <div key={hazard.name} className="panel p-4 hover:border-primary/30 transition-all duration-200">
            <h3 className="text-lg font-medium mb-3">{hazard.name}</h3>
            <div className="space-y-1.5">
              {hazard.signals.map((signal) => (
                <div key={signal} className="flex items-center gap-2 text-sm">
                  <div className="h-1.5 w-1.5 rounded-full bg-muted" />
                  <span>{signal}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

// ============================================================================
// SECTION 05: COMMAND CENTER - LARGE DASHBOARD PREVIEW
// ============================================================================
async function CommandCenterSection() {
  const [nodes, alerts] = await Promise.all([
    mockApi.nodes.list(),
    mockApi.alerts.list(),
  ]);

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-16">
      <div className="text-center">
        <p className="label-mono text-sm tracking-widest text-faint">ONE OPERATIONAL VIEW FOR THE ENVIRONMENT</p>
        <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
          The SentinelGrid Command Center
        </h2>
        <p className="mt-4 text-lg leading-relaxed text-muted max-w-2xl mx-auto">
          Transform distributed environmental telemetry into a unified operational picture of risk, hotspots and emerging events.
        </p>
        <div className="mt-8">
          <Link href="/dashboard" className="btn btn-primary px-6 py-3 text-base">
            Open Command Center →
          </Link>
        </div>
      </div>
      
      {/* Large dashboard preview */}
      <div className="mt-12 panel rounded-2xl overflow-hidden border-2 border-primary/20">
        <HazardMap nodes={nodes} alerts={alerts} live={false} simulation={true} />
      </div>
    </section>
  );
}

// ============================================================================
// SECTION 06: FIELD NETWORK - ARCHITECTURE DIAGRAM
// ============================================================================
function FieldNetworkSection() {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-16">
      <div className="text-center">
        <p className="label-mono text-sm tracking-widest text-faint">SCALABLE ARCHITECTURE</p>
        <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
          From One Node to a State-Wide Network
        </h2>
        <p className="mt-4 text-lg leading-relaxed text-muted max-w-2xl mx-auto">
          Deploy modular intelligence wherever environmental risk begins.
        </p>
      </div>
      
      <div className="mt-16 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        {/* Network diagram */}
        <div className="space-y-8">
          <div className="space-y-6">
            <div className="flex items-center gap-4">
              <div className="h-3 w-3 rounded-full bg-primary animate-pulse" />
              <span className="label-mono text-xs">FIELD NODE</span>
            </div>
            <div className="ml-7"><div className="h-px bg-gradient-to-r from-transparent via-primary/60 to-transparent animate-pulse-slow" /></div>
            <div className="flex items-center gap-4">
              <div className="h-3 w-3 rounded-full bg-primary animate-pulse" />
              <span className="label-mono text-xs">EDGE AI</span>
            </div>
            <div className="ml-7"><div className="h-px bg-gradient-to-r from-transparent via-primary/60 to-transparent animate-pulse-slow" /></div>
            <div className="flex items-center gap-4">
              <div className="h-3 w-3 rounded-full bg-primary animate-pulse" />
              <span className="label-mono text-xs">LoRaWAN / 4G</span>
            </div>
            <div className="ml-7"><div className="h-px bg-gradient-to-r from-transparent via-primary/60 to-transparent animate-pulse-slow" /></div>
            <div className="flex items-center gap-4">
              <div className="h-3 w-3 rounded-full bg-primary animate-pulse" />
              <span className="label-mono text-xs">REGIONAL GATEWAY</span>
            </div>
            <div className="ml-7"><div className="h-px bg-gradient-to-r from-transparent via-primary/60 to-transparent animate-pulse-slow" /></div>
            <div className="flex items-center gap-4">
              <div className="h-3 w-3 rounded-full bg-primary animate-pulse" />
              <span className="label-mono text-xs">CENTRAL PLATFORM</span>
            </div>
          </div>
        </div>
        
        {/* Deployment locations */}
        <div className="space-y-4">
          <div className="flex items-center gap-3"><div className="h-2 w-2 rounded-full bg-muted" /><span className="label-mono text-xs">VILLAGE</span></div>
          <div className="flex items-center gap-3"><div className="h-2 w-2 rounded-full bg-muted" /><span className="label-mono text-xs">RIVER</span></div>
          <div className="flex items-center gap-3"><div className="h-2 w-2 rounded-full bg-muted" /><span className="label-mono text-xs">TOWN</span></div>
          <div className="flex items-center gap-3"><div className="h-2 w-2 rounded-full bg-muted" /><span className="label-mono text-xs">INDUSTRIAL</span></div>
          <div className="flex items-center gap-3"><div className="h-2 w-2 rounded-full bg-muted" /><span className="label-mono text-xs">AGRICULTURAL</span></div>
          <div className="flex items-center gap-3"><div className="h-2 w-2 rounded-full bg-muted" /><span className="label-mono text-xs">FOREST</span></div>
        </div>
      </div>
    </section>
);
}

// ============================================================================
// MAIN PAGE COMPONENT
// ============================================================================

export default function Page() {
  return (
    <>
      <HeroSection />
      <TheNetworkSection />
      <EdgeFirstSection />
      <MultiHazardSection />
      <CommandCenterSection />
      <FieldNetworkSection />
    </>
  );
}