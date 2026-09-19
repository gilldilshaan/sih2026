"use client";

import { useState } from "react";
import { SeverityBadge } from "@/components/shared/SeverityBadge";
import type { Alert } from "@/types/api";

export interface AlertCardProps {
  alert: Alert;
  onAcknowledge?: () => void;
}

const RAIL_CLASS: Record<string, string> = {
  LOW: "border-l-ok",
  MEDIUM: "border-l-warn",
  HIGH: "border-l-high",
  CRITICAL: "border-l-crit",
};

export function AlertCard({ alert, onAcknowledge }: AlertCardProps) {
  const [localAcknowledged, setLocalAcknowledged] = useState(alert.acknowledged);
  const isCritical = alert.severity === "CRITICAL" && !localAcknowledged;

  const handleAcknowledge = () => {
    setLocalAcknowledged(true);
    onAcknowledge?.();
  };

  return (
    <div
      className={`flex items-start gap-3 rounded-xl border-l-2 px-3.5 py-2.5 transition-all duration-300 ${
        RAIL_CLASS[alert.severity] ?? "border-l-border"
      } ${
        isCritical
          ? "border border-crit/30 bg-crit/[0.07] shadow-[0_0_20px_rgba(248,113,113,0.10)] hover:bg-crit/[0.12]"
          : "border border-hairline bg-white/[0.02] shadow-panel hover:bg-white/[0.04]"
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <SeverityBadge severity={alert.severity} />
          <span className="num text-xs font-medium uppercase tracking-[0.14em]">
            {alert.hazard.replace("_", " ")}
          </span>
          {alert.risk_score !== null && alert.risk_score !== undefined && (
            <span
              className="chip py-0!"
              title="Model risk score at the time of the alert"
            >
              risk {alert.risk_score.toFixed(2)}
            </span>
          )}
          <span className="num ml-auto flex-none text-xs text-faint">
            {alert.node_id}
          </span>
        </div>
        <p className="mt-1 text-sm leading-6 text-muted">{alert.message}</p>
      </div>
      {!localAcknowledged && onAcknowledge && (
        <button
          onClick={handleAcknowledge}
          className={`flex-none self-center rounded-md border px-2.5 py-1 text-xs font-medium transition-colors duration-200 active:scale-[0.98] ${
            isCritical
              ? "border-crit/40 text-crit hover:bg-crit/10"
              : "border-border text-primary hover:border-primary/40 hover:bg-primary/10"
          }`}
          aria-label={`Acknowledge ${alert.severity} ${alert.hazard} alert for ${alert.node_id}`}
        >
          Acknowledge
        </button>
      )}
      {localAcknowledged && (
        <span className="flex-none self-center text-xs text-ok">Acknowledged</span>
      )}
    </div>
  );
}
