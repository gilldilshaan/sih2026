import type { SensorReading } from "@/types/api";

const TREND_LABEL: Record<"up" | "down" | "stable", string> = {
  up: "rising",
  down: "falling",
  stable: "stable",
};

export function TelemetryCard({
  label,
  value,
  unit,
  trend,
}: {
  label: string;
  value: number | null | undefined;
  unit: string;
  trend?: "up" | "down" | "stable";
}) {
  const hasValue = value !== null && value !== undefined;
  const trendClass =
    trend === "up" ? "text-ok" : trend === "down" ? "text-crit" : "text-faint";

  return (
    <div className="px-5 py-1">
      <p className="label-mono">{label}</p>
      <p className="num mt-2 text-2xl font-medium leading-none">
        {hasValue ? value : <span className="text-faint">N/A</span>}
        {hasValue && <span className="ml-1 text-xs font-normal text-muted">{unit}</span>}
      </p>
      <p className={`mt-2 inline-flex items-center gap-1 text-xs ${trendClass}`}>
        {trend ? (
          <>
            <svg
              className="h-3 w-3"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              {trend === "up" && <path d="M7 17L17 7M9 7h8v8" />}
              {trend === "down" && <path d="M7 7l10 10M17 9v8H9" />}
              {trend === "stable" && <path d="M5 12h14" />}
            </svg>
            {TREND_LABEL[trend]}
          </>
        ) : (
          "N/A"
        )}
      </p>
    </div>
  );
}

export function TelemetryCards({ readings }: { readings: SensorReading[] }) {
  const channels = [
    { label: "Stage (gauge zero)", field: "water_level", unit: "m" },
    { label: "Rainfall", field: "rainfall", unit: "mm/h" },
    { label: "Temperature", field: "temperature", unit: "°C" },
    { label: "Humidity", field: "humidity", unit: "%" },
    { label: "Smoke", field: "smoke_level", unit: "ppm" },
    { label: "Air quality", field: "air_quality", unit: "AQI" },
  ];

  const latestNode = readings[0]?.node_id;

  return (
    <section className="panel py-4">
      <div className="flex flex-wrap items-center justify-between gap-2 px-5">
        <p className="label-mono">Live telemetry</p>
        <span className="chip">Latest node · {latestNode ?? "N/A"}</span>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-y-5 sm:grid-cols-3 sm:divide-x sm:divide-border xl:grid-cols-6">
        {channels.map(({ label, field, unit }) => {
          const reading = readings[0] ?? null;
          const value = reading
            ? (reading[field as keyof SensorReading] as number | null)
            : null;
          const trend = determineTrend(readings, field);

          return (
            <TelemetryCard key={label} label={label} value={value} unit={unit} trend={trend} />
          );
        })}
      </div>
    </section>
  );
}

function determineTrend(readings: SensorReading[], field: string): "up" | "down" | "stable" | undefined {
  const values = readings
    .map((r) => r[field as keyof SensorReading])
    .filter((v): v is number => v !== null && v !== undefined);

  if (values.length < 2) return undefined;

  const first = values[0];
  const last = values[values.length - 1];

  if (last > first + 0.5) return "up";
  if (last < first - 0.5) return "down";
  return "stable";
}
