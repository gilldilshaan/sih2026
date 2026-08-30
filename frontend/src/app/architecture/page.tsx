import Link from "next/link";
import { Container } from "@/components/ui/layout";
import { PageHeader } from "@/components/shared/PageHeader";
import { ENGINE_LABEL, type HazardEngine } from "@/lib/geo/network";

export const metadata = {
  title: "Architecture — SentinelGrid",
  description:
    "Sensor node architecture, telemetry flow, hazard detection engines and the ESP32 ingestion contract for the Environmental Intelligence Network.",
};

const NODE_FLOW = [
  {
    stage: "INPUT LAYER",
    detail: "Water level · rain gauge · temperature/RH · smoke · PM2.5/PM10 · gas · soil moisture · vibration",
    tag: "SENSORS",
  },
  {
    stage: "EDGE COMPUTING",
    detail: "ESP32 / Edge MCU — ADC sampling, sensor validation, watchdogs",
    tag: "ESP32",
  },
  {
    stage: "LOCAL PROCESSING",
    detail: "Noise filtering · missing-value handling (gaps stay gaps) · causal feature extraction (lags, deltas, rolling stats)",
    tag: "PREPROCESS",
  },
  {
    stage: "EDGE INTELLIGENCE",
    detail: "Flood risk inference · anomaly detection · hazard classification — scored locally before anything leaves the node",
    tag: "INFERENCE",
  },
  {
    stage: "COMMUNICATION",
    detail: "LoRa / Wi-Fi / NB-IoT / Cellular — only critical insights and compressed features transmit",
    tag: "TRANSPORT",
  },
  {
    stage: "REGIONAL PLATFORM",
    detail: "Inference API · risk engine · command-center dashboard · alert fan-out",
    tag: "STATE CC",
  },
];

const HAZARD_MATRIX: {
  hazard: string;
  engine: HazardEngine;
  inputs: string;
  status: string;
  real: boolean;
}[] = [
  {
    hazard: "Flood",
    engine: "AI_MODEL_ACTIVE",
    inputs: "Water level + rainfall",
    status: "GradientBoosting v2.0 · trained on CWC gauges · live API",
    real: true,
  },
  {
    hazard: "Forest fire",
    engine: "EDGE_RULE_ENGINE",
    inputs: "Temperature + smoke + humidity",
    status: "Rule thresholds at the node (real-time) + seasonal fire-susceptibility model (trained on 445k VIIRS hotspot records, 2021–2024)",
    real: false,
  },
  {
    hazard: "Air quality",
    engine: "THRESHOLD_ANALYSIS",
    inputs: "PM2.5/PM10 (AQI)",
    status: "CPCB-band threshold analysis",
    real: false,
  },
  {
    hazard: "Industrial",
    engine: "ANOMALY_DETECTION",
    inputs: "Gas / smoke index vs 7-day baseline",
    status: "Baseline anomaly rules (demo)",
    real: false,
  },
  {
    hazard: "Landslide",
    engine: "GEO_THRESHOLDS",
    inputs: "Soil moisture + triggering rainfall",
    status: "Saturation thresholds (demo)",
    real: false,
  },
];

const ESP32_PAYLOAD = `POST /v1/ingest/telemetry
{
  "node_id": "JH-FLD-001",
  "timestamp": "2026-08-29T06:00:00Z",
  "location": { "lat": 22.8156, "lng": 86.2161 },
  "sensors": {
    "water_level": 5.31,
    "rainfall": 12.4,
    "temperature": 29.1,
    "humidity": 74.0,
    "pm25": 42.0,
    "smoke": 110,
    "gas": 3,
    "soil_moisture": 38.5,
    "vibration": 0.02
  }
}`;

export default function ArchitecturePage() {
  return (
    <Container>
      <PageHeader
        label="SYSTEM ARCHITECTURE"
        title="System Architecture"
        subtitle="From the sensor to the state command center — and what is real today."
      />

      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Node hardware flow */}
        <section className="panel p-5 lg:col-span-5">
          <p className="label-mono">Smart node architecture</p>
          <div className="mt-4">
            {NODE_FLOW.map((f, i) => (
              <div key={f.stage}>
                <div className="rounded-lg border border-border bg-raised/30 px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="num text-xs font-bold tracking-[0.16em] text-foreground">
                      {f.stage}
                    </p>
                    <span className="chip !py-0 text-[9px]">{f.tag}</span>
                  </div>
                  <p className="mt-1 text-xs leading-5 text-muted">{f.detail}</p>
                </div>
                {i < NODE_FLOW.length - 1 && (
                  <div className="flex justify-center py-1" aria-hidden="true">
                    <span className="text-faint">↓</span>
                  </div>
                )}
              </div>
            ))}
          </div>
          <p className="mt-3 border-t border-border pt-3 text-xs leading-5 text-muted">
            Only critical information transmits upstream — the node stays fully
            operational through connectivity outages.
          </p>
        </section>

        <div className="flex flex-col gap-4 lg:col-span-7">
          {/* Hazard authenticity matrix */}
          <section className="panel p-5">
            <p className="label-mono">Hazard detection — authenticity matrix</p>
            <p className="mt-1 text-xs text-faint">
              Only flood risk is scored by a trained AI model today. Everything else
              is honest rule/threshold engineering, labeled as such everywhere it
              appears in the UI.
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="label-mono py-2 pr-3">Hazard</th>
                    <th className="label-mono py-2 pr-3">Engine</th>
                    <th className="label-mono py-2 pr-3">Inputs</th>
                    <th className="label-mono py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {HAZARD_MATRIX.map((h) => (
                    <tr key={h.hazard} className="border-b border-border/60">
                      <td className="py-2.5 pr-3 font-medium">{h.hazard}</td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`chip !py-0 ${
                            h.real ? "border-ok/40 text-ok" : "text-muted"
                          }`}
                        >
                          {ENGINE_LABEL[h.engine]}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-muted">{h.inputs}</td>
                      <td className="py-2.5 text-xs text-muted">{h.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* ESP32 contract */}
          <section className="panel p-5">
            <p className="label-mono">ESP32 telemetry ingestion contract</p>
            <p className="mt-1 text-xs text-faint">
              The platform is hardware-ready: nodes POST this payload to the
              regional inference service, which validates and routes each hazard
              stream to its engine (flood → trained ML; fire/air/industrial → rule
              engines). Hardware is not required for the demo.
            </p>
            <pre className="mt-3 overflow-x-auto rounded-lg border border-border bg-background/70 p-4 font-mono text-[11px] leading-5 text-muted">
              {ESP32_PAYLOAD}
            </pre>
            <p className="mt-3 text-xs text-muted">
              Contract details:{" "}
              <span className="font-mono text-foreground">CONTRACTS.md</span> ·{" "}
              <Link href="/dashboard" className="text-primary hover:underline">
                see it live in the Command Center →
              </Link>
            </p>
          </section>

          {/* What is real today */}
          <section className="panel p-5">
            <p className="label-mono">What is real today</p>
            <ul className="mt-2 space-y-1.5 text-xs leading-5 text-muted">
              <li>
                <span className="chip border-ok/40 py-0 text-ok">REAL ML</span>{" "}
                Flood exceedance model trained on 831k+ rows of CWC river-gauge
                telemetry (2021–2025), recall 0.93 on the 2025 hold-out.
              </li>
              <li>
                <span className="chip border-ok/40 py-0 text-ok">REAL API</span>{" "}
                FastAPI inference service — validated 4/4 demo scenarios through
                the live model end-to-end.
              </li>
              <li>
                <span className="chip border-primary/40 py-0 text-primary">FIRE SUSCEPTIBILITY ML</span>{" "}
                Second trained model (beta): daily fire-occurrence probability per
                pilot zone from 445k VIIRS hotspot records + CWC gauge rainfall —
                served at <span className="font-mono">/v1/fire/susceptibility</span>. Seasonal
                intelligence, clearly separated from the real-time rule engine.
              </li>
              <li>
                <span className="chip py-0">DEMO DATA</span> Non-flood node
                telemetry, scenario injections and future states are simulation,
                always labeled.
              </li>
            </ul>
          </section>
        </div>
      </div>
    </Container>
  );
}
