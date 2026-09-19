import type { Severity } from "@/types/api";

export const SEVERITY_CONFIG = {
  LOW: { color: "text-ok", dot: "dot-ok", label: "Normal" },
  MEDIUM: { color: "text-warn", dot: "dot-warn", label: "Watch" },
  HIGH: { color: "text-high", dot: "dot-high", label: "Warning" },
  CRITICAL: { color: "text-crit", dot: "dot-crit", label: "Critical" },
} as const;

export function SeverityBadge({ severity }: { severity: Severity }) {
  const config = SEVERITY_CONFIG[severity];
  return (
    <span
      className={`inline-flex flex-none items-center gap-2 rounded-full border border-hairline bg-white/[0.04] px-2.5 py-0.5 text-xs font-medium ${config.color}`}
    >
      <span className={`dot ${config.dot}`} aria-hidden="true" />
      {config.label}
    </span>
  );
}
