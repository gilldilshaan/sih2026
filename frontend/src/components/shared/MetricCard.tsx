"use client";

import { ChevronUpIcon, ChevronDownIcon, MinusIcon } from "@radix-ui/react-icons";
import { COLORS } from "@/lib/design-system/tokens";

interface MetricCardProps {
  value: number | string;
  label: string;
  subtitle?: string;
  unit?: string;
  trend?: number;
  trendPositive?: boolean;
  trendNeutral?: boolean;
  icon?: React.ReactNode;
  riskLevel?: 'low' | 'moderate' | 'high' | 'critical';
}

export function MetricCard({
  value,
  label,
  subtitle,
  unit = "",
  trend,
  trendPositive = true,
  trendNeutral = false,
  icon,
  riskLevel,
}: MetricCardProps) {
  // Determine trend color based on risk level or trend
  const trendColor = riskLevel 
    ? COLORS.risk[riskLevel as keyof typeof COLORS.risk]
    : trendNeutral 
      ? COLORS.muted
      : trendPositive 
        ? COLORS.risk.low
        : COLORS.risk.critical;

  const trendBg = riskLevel
    ? COLORS.riskBg[riskLevel as keyof typeof COLORS.riskBg]
    : trendNeutral
      ? 'rgba(155, 168, 161, 0.10)'
      : trendPositive
        ? COLORS.riskBg.low
        : COLORS.riskBg.critical;

  return (
    <div className="metric-card group">
      <div className="flex items-start justify-between mb-8">
        {icon && (
          <div 
            className="text-muted group-hover:text-foreground transition-colors"
            style={{ color: riskLevel ? COLORS.risk[riskLevel as keyof typeof COLORS.risk] : undefined }}
          >
            {icon}
          </div>
        )}
        {trend !== undefined && (
          <div 
            className="metric-trend"
            style={{
              backgroundColor: trendBg,
              borderColor: trendColor + '33', // 20% opacity
              color: trendColor,
            }}
          >
            {trendNeutral ? (
              <MinusIcon className="w-3 h-3" />
            ) : trendPositive ? (
              <ChevronUpIcon className="w-3 h-3" />
            ) : (
              <ChevronDownIcon className="w-3 h-3" />
            )}
            <span>{Math.abs(trend)}%</span>
          </div>
        )}
      </div>
      <div className="flex items-baseline gap-2 mb-2">
        <span className="metric-value">{value}</span>
        {unit && <span className="text-muted text-body">{unit}</span>}
      </div>
      <div className="metric-label">{label}</div>
      {subtitle && <div className="text-muted text-sm mt-2">{subtitle}</div>}
    </div>
  );
}
