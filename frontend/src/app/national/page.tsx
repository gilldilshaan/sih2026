import Link from "next/link";
import { Container } from "@/components/ui/layout";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  FUTURE_STATES,
  JHARKHAND,
  STATUS_LABEL,
  type DeploymentStatus,
} from "@/lib/geo/network";

export const metadata = {
  title: "National View — SentinelGrid",
  description:
    "National architecture preview of the Environmental Intelligence Network: Jharkhand pilot, expansion-ready and future states.",
};

const STATUS_STYLE: Record<DeploymentStatus, string> = {
  ACTIVE_PILOT: "border-ok/40 bg-ok/10 text-ok",
  EXPANSION_READY: "border-primary/40 bg-primary/10 text-primary",
  FUTURE_DEPLOYMENT: "border-border bg-raised/40 text-muted",
};

const STATUS_DOT: Record<DeploymentStatus, string> = {
  ACTIVE_PILOT: "dot-ok",
  EXPANSION_READY: "dot-warn",
  FUTURE_DEPLOYMENT: "dot-off",
};

// Simplified India outline (lng, lat) — illustrative only.
const INDIA_OUTLINE: [number, number][] = [
  [68.2, 23.7], [69.3, 22.6], [70.0, 22.3], [70.7, 20.9], [72.2, 21.1],
  [72.9, 19.1], [73.5, 15.9], [74.4, 14.4], [75.5, 11.8], [77.0, 8.2],
  [77.5, 8.1], [78.1, 8.9], [79.3, 10.3], [80.3, 13.4], [80.1, 15.6],
  [81.2, 16.3], [82.3, 17.0], [84.0, 18.3], [85.4, 19.5], [86.5, 20.1],
  [87.1, 21.6], [88.2, 21.7], [88.9, 22.9], [88.2, 24.5], [88.4, 26.3],
  [87.0, 26.4], [85.0, 26.9], [83.0, 27.4], [81.0, 28.4], [79.0, 29.1],
  [78.0, 30.9], [76.5, 30.9], [75.3, 29.9], [74.0, 30.4], [72.6, 29.0],
  [71.0, 27.9], [70.1, 26.6], [69.0, 25.5], [68.2, 23.7],
];

const MAP_W = 460;
const MAP_H = 520;
const LNG0 = 67.5;
const LNG1 = 94.0;
const LAT0 = 7.5;
const LAT1 = 31.5;

function px(lng: number, lat: number): { x: number; y: number } {
  return {
    x: ((lng - LNG0) / (LNG1 - LNG0)) * MAP_W,
    y: ((LAT1 - lat) / (LAT1 - LAT0)) * MAP_H,
  };
}

function IndiaMap() {
  const path =
    INDIA_OUTLINE.map(([lng, lat], i) => {
      const { x, y } = px(lng, lat);
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(" ") + " Z";

  const pilot = px(JHARKHAND.lng, JHARKHAND.lat);

  return (
    <svg
      viewBox={`0 0 ${MAP_W} ${MAP_H}`}
      className="h-auto w-full"
      role="img"
      aria-label="Illustrative India outline with the Jharkhand pilot highlighted"
    >
      <path d={path} fill="rgba(22,29,42,0.85)" stroke="#2c3648" strokeWidth={1.4} />
      {FUTURE_STATES.map((s) => {
        const p = px(s.lng, s.lat);
        return (
          <g key={s.state}>
            <circle cx={p.x} cy={p.y} r={4} fill="#3a4457" />
            <text x={p.x + 8} y={p.y + 3} fontSize={9} fill="#8b95a7" fontFamily="monospace">
              {s.state.toUpperCase()}
            </text>
          </g>
        );
      })}
      <g>
        <circle cx={pilot.x} cy={pilot.y} r={12} fill="rgba(61,220,151,0.12)">
          <animate attributeName="r" values="9;15;9" dur="2.6s" repeatCount="indefinite" />
        </circle>
        <circle cx={pilot.x} cy={pilot.y} r={5} fill="#3ddc97" />
        <text
          x={pilot.x + 10}
          y={pilot.y - 8}
          fontSize={10.5}
          fontWeight={700}
          fill="#3ddc97"
          fontFamily="monospace"
        >
          JHARKHAND
        </text>
        <text x={pilot.x + 10} y={pilot.y + 5} fontSize={8.5} fill="#3ddc97cc" fontFamily="monospace">
          ACTIVE PILOT
        </text>
      </g>
    </svg>
  );
}

const HIERARCHY = [
  { level: "INDIA", detail: "National Environmental Intelligence Network", tone: "text-primary" },
  { level: "STATE", detail: "Jharkhand — live command center · 5 future states mapped", tone: "text-foreground" },
  { level: "DISTRICT", detail: "East Singhbhum (pilot) · Ranchi · Dhanbad · Bokaro", tone: "text-foreground" },
  { level: "LOCAL ZONE", detail: "Subarnarekha Basin · Industrial Belt · Dalma Hills", tone: "text-foreground" },
  { level: "SENSOR NODE", detail: `${JHARKHAND.districts[0].zones.reduce((n, z) => n + z.nodes.length, 0)} pilot nodes · ESP32 edge AI`, tone: "text-foreground" },
  { level: "SENSOR STREAMS", detail: "Water level · rainfall · temp/RH · smoke · AQI · soil moisture", tone: "text-muted" },
];

export default function NationalPage() {
  return (
    <Container>
      <div className="eyebrow">
        <span className="dot dot-ok" />
        NATIONAL DEPLOYMENT
      </div>

      <PageHeader
        label="NATIONAL VIEW"
        title="National Environmental Intelligence Network"
        subtitle="Pilot-tested locally. Architected nationally."
      />

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span className="chip border-primary/40 text-primary">
          National Architecture Preview
        </span>
        <span className="chip">Scalable network view</span>
        <span className="text-xs text-faint">
          No live sensor data exists outside the Jharkhand pilot — future states are
          architecture placeholders, deliberately not simulated.
        </span>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="panel p-5 lg:col-span-5">
          <p className="label-mono">Deployment map · illustrative outline</p>
          <div className="mt-3">
            <IndiaMap />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="chip">
              <span className="dot dot-ok" />
              Active pilot
            </span>
            <span className="chip">
              <span className="dot dot-warn" />
              Expansion ready
            </span>
            <span className="chip">
              <span className="dot dot-off" />
              Future deployment
            </span>
          </div>
        </section>

        <div className="flex flex-col gap-4 lg:col-span-7">
          <section className="panel p-5">
            <p className="label-mono">States</p>
            <div className="mt-3 space-y-2">
              <Link
                href="/dashboard"
                className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors duration-200 hover:bg-raised/60 ${STATUS_STYLE.ACTIVE_PILOT}`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="dot dot-ok" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">Jharkhand</p>
                    <p className="text-xs text-muted">
                      East Singhbhum pilot · real CWC-trained flood model · 6 nodes
                    </p>
                  </div>
                </div>
                <span className="num text-[11px] font-bold tracking-[0.14em] shrink-0">
                  {STATUS_LABEL.ACTIVE_PILOT} →
                </span>
              </Link>
              {FUTURE_STATES.map((s) => (
                <div
                  key={s.state}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${STATUS_STYLE[s.status]}`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className={`dot ${STATUS_DOT[s.status]}`} />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">{s.state}</p>
                      <p className="text-xs text-faint">{s.note}</p>
                    </div>
                  </div>
                  <span className="num text-[11px] tracking-[0.14em] shrink-0">
                    {STATUS_LABEL[s.status]}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="panel p-5">
            <p className="label-mono">Network hierarchy</p>
            <div className="mt-3">
              {HIERARCHY.map((h, i) => (
                <div key={h.level} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span
                      className={`num flex h-6 w-6 items-center justify-center rounded-full border-hairline bg-white/[0.04] text-[10px] font-bold ${h.tone}`}
                    >
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    {i < HIERARCHY.length - 1 && (
                      <span className="my-1 w-px flex-1 bg-hairline" />
                    )}
                  </div>
                  <div className="pb-4">
                    <p className={`flex items-center gap-2 num text-xs font-bold tracking-[0.14em] ${h.tone}`}>
                      <span className={`dot ${i <= 1 ? "dot-ok" : "dot-warn"}`} />
                      {h.level}
                    </p>
                    <p className="text-xs text-muted">{h.detail}</p>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-2 border-t border-hairline pt-3 text-xs leading-5 text-muted">
              <span className="font-medium text-foreground">
                Validated at the state pilot level. Designed for national deployment.
              </span>{" "}
              Adding a state = registry entry + node onboarding; the inference API,
              risk bands and alert flow are state-agnostic.
            </p>
          </section>
        </div>
      </div>
    </Container>
  );
}