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

  const handleAcknowledge = () => {
    setLocalAcknowledged(true);
    onAcknowledge?.();
  };

  return (
    <div
      className={`flex items-start gap-3 rounded-r-lg border-l-2 px-3.5 py-2.5 transition-colors duration-200 ${
        RAIL_CLASS[alert.severity] ?? "border-l-border"
      } ${
        alert.severity === "CRITICAL" && !localAcknowledged
          ? "bg-crit/[0.05] hover:bg-crit/[0.09]"
          : "bg-raised/25 hover:bg-raised/60"
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <SeverityBadge severity={alert.severity} />
          <span className="num text-xs font-medium uppercase tracking-[0.14em]">
            {alert.hazard.replace("_", " ")}
          </span>
          <span className="num ml-auto text-xs text-faint">
            {new Date(alert.timestamp).toLocaleTimeString()}
          </span>
        </div>
        <p className="mt-1 text-sm leading-6 text-muted">{alert.message}</p>
      </div>
      {!localAcknowledged && onAcknowledge && (
        <button
          onClick={handleAcknowledge}
          className="flex-none self-center rounded-md border border-border px-2.5 py-1 text-xs font-medium text-primary transition-colors duration-200 hover:border-primary/40 hover:bg-primary/10 active:scale-[0.98]"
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
