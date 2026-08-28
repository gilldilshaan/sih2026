import type { Alert } from "@/types/api";
import { AlertCard } from "@/components/alerts/AlertCard";
import { EmptyState } from "@/components/shared/EmptyState";

export interface AlertRailProps {
  alerts: Alert[];
  onAcknowledge?: (alertId: string) => void;
}

const SEVERITY_ORDER: Record<string, number> = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
};

export function AlertRail({ alerts, onAcknowledge }: AlertRailProps) {
  const sorted = [...alerts].sort(
    (a, b) => (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9)
  );

  return (
    <section className="panel flex flex-col p-4">
      <div className="flex items-center justify-between">
        <p className="label-mono">Active alerts</p>
        <span
          className={`num text-xs ${
            alerts.length > 0 ? "text-crit" : "text-faint"
          }`}
        >
          {alerts.length}
        </span>
      </div>

      <div className="mt-3 flex flex-1 flex-col gap-2">
        {alerts.length === 0 ? (
          <EmptyState
            title="No active alerts"
            description="All monitored nodes are within normal levels."
          />
        ) : (
          sorted.map((alert) => (
            <AlertCard
              key={alert.id}
              alert={alert}
              onAcknowledge={onAcknowledge ? () => onAcknowledge(alert.id) : undefined}
            />
          ))
        )}
      </div>
    </section>
  );
}
