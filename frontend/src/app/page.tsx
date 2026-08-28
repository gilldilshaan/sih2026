import Link from "next/link";

const FEATURES = [
  {
    title: "Multi-hazard field nodes",
    body: "Flood, fire and air-quality stations report water level, smoke and AQI on one shared timeline.",
  },
  {
    title: "Two-stage evaluation",
    body: "Telemetry is scored against physical thresholds first, then reviewed by an LLM evaluator for context.",
  },
  {
    title: "Actions, not just alarms",
    body: "Every alert carries a risk score and a recommended action so operators know what to do next.",
  },
];

export default function Home() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
      <p className="label-mono">SIH 26178 · Field hazard monitoring</p>
      <h1 className="mt-4 max-w-2xl text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">
        See environmental hazards before they become emergencies.
      </h1>
      <p className="mt-5 max-w-xl text-base leading-7 text-muted">
        SentinelGrid turns raw sensor telemetry from field stations into a
        live risk picture — scored, explained, and routed to the people who
        need to act on it.
      </p>
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <Link href="/dashboard" className="btn btn-primary">
          Open operations dashboard
        </Link>
        <Link href="/nodes" className="btn btn-ghost">
          View node stations
        </Link>
      </div>

      <dl className="mt-20 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-3">
        {FEATURES.map((feature) => (
          <div key={feature.title} className="bg-panel p-6">
            <dt className="font-medium">{feature.title}</dt>
            <dd className="mt-2 text-sm leading-6 text-muted">{feature.body}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
