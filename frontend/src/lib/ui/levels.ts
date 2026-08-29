// Shared presentation styles for ML risk bands. Colors come from the design
// tokens (globals.css @theme). Bands are the backend's operational levels —
// nothing here changes their meaning.

export type RiskBand = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export const BAND_TEXT: Record<RiskBand, string> = {
  LOW: "text-ok",
  MEDIUM: "text-warn",
  HIGH: "text-high",
  CRITICAL: "text-crit",
};

export const BAND_BORDER: Record<RiskBand, string> = {
  LOW: "border-ok/35",
  MEDIUM: "border-warn/35",
  HIGH: "border-high/35",
  CRITICAL: "border-crit/40",
};

export const BAND_WASH: Record<RiskBand, string> = {
  LOW: "bg-ok/[0.05]",
  MEDIUM: "bg-warn/[0.05]",
  HIGH: "bg-high/[0.05]",
  CRITICAL: "bg-crit/[0.06]",
};

export const BAND_HEX: Record<RiskBand, string> = {
  LOW: "#3ddc97",
  MEDIUM: "#fbbf24",
  HIGH: "#fb923c",
  CRITICAL: "#f87171",
};

/** The UI displays MEDIUM as MODERATE (matches the operational vocabulary). */
export function bandLabel(level: string): string {
  const l = level.toUpperCase();
  return l === "MEDIUM" ? "MODERATE" : l;
}

/** ML band → API Severity; INDICATIVE (unregistered stations) has no band. */
export function bandToSeverity(level: string): RiskBand | null {
  const l = level.toUpperCase();
  return l === "LOW" || l === "MEDIUM" || l === "HIGH" || l === "CRITICAL"
    ? (l as RiskBand)
    : null;
}

export function bandStyles(level: string): string {
  const band = bandToSeverity(level);
  return band ? `${BAND_TEXT[band]} ${BAND_BORDER[band]} ${BAND_WASH[band]}` : "text-faint border-border";
}
