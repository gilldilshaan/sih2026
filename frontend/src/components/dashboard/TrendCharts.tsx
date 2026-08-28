import {
  CartesianGrid,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import type { SensorReading, Prediction, Severity } from "@/types/api";

const AXIS = {
  stroke: "#232c3d",
  tick: { fill: "#8b95a7", fontSize: 10 },
  tickLine: false,
};

const TOOLTIP_STYLE = {
  backgroundColor: "#0f141d",
  border: "1px solid #1d2532",
  borderRadius: 8,
  fontSize: 12,
  color: "#e8ebf1",
};

function ChartBlock({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="label-mono">{label}</p>
      <div className="mt-2">
        <ResponsiveContainer width="100%" height={140}>
          {children as any}
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function TrendCharts({ readings, predictions }: { readings: SensorReading[]; predictions: Prediction[] }) {
  const waterLevels = readings
    .filter((r) => r.water_level !== null)
    .map((r) => ({
      timestamp: new Date(r.timestamp).toLocaleTimeString(),
      water_level: r.water_level,
    }));

  const rainfallData = readings
    .filter((r) => r.rainfall !== null)
    .map((r) => ({
      timestamp: new Date(r.timestamp).toLocaleTimeString(),
      rainfall: r.rainfall,
    }));

  const riskScores = predictions
    .map((p) => ({
      timestamp: new Date(p.timestamp).toLocaleTimeString(),
      risk_score: p.risk_score,
      severity: p.severity,
    }));

  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
      <ChartBlock label="Water level · cm">
        <LineChart data={waterLevels}>
          <CartesianGrid stroke="#1d2532" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="timestamp" minTickGap={40} {...AXIS} />
          <YAxis width={38} {...AXIS} />
          <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "#8b95a7" }} />
          <Line type="monotone" dataKey="water_level" stroke="#3ddc97" strokeWidth={2} dot={false} />
        </LineChart>
      </ChartBlock>

      <ChartBlock label="Rainfall · mm/h">
        <LineChart data={rainfallData}>
          <CartesianGrid stroke="#1d2532" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="timestamp" minTickGap={40} {...AXIS} />
          <YAxis width={38} {...AXIS} />
          <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "#8b95a7" }} />
          <Line type="monotone" dataKey="rainfall" stroke="#fbbf24" strokeWidth={2} dot={false} />
        </LineChart>
      </ChartBlock>

      <ChartBlock label="Risk score · 0–1">
        <LineChart data={riskScores}>
          <CartesianGrid stroke="#1d2532" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="timestamp" minTickGap={40} {...AXIS} />
          <YAxis width={38} domain={[0, 1]} {...AXIS} />
          <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "#8b95a7" }} />
          <Line
            type="monotone"
            dataKey="risk_score"
            stroke={getSeverityColor(riskScores[riskScores.length - 1]?.severity)}
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </ChartBlock>
    </div>
  );
}

function getSeverityColor(severity: Severity | string | undefined): string {
  const colors: Record<Severity, string> = {
    LOW: "#3ddc97",
    MEDIUM: "#fbbf24",
    HIGH: "#fb923c",
    CRITICAL: "#f87171",
  };
  return colors[severity as Severity] ?? "#8b95a7";
}
