"use client";

import { COLORS } from "@/lib/design-system/tokens";

interface InsightCardProps {
  number: string;
  title: string;
  description: string;
  impact?: "low" | "medium" | "high" | "critical";
  riskLevel?: 'low' | 'moderate' | 'high' | 'critical';
}

export function InsightCard({ 
  number, 
  title, 
  description, 
  impact = "medium",
  riskLevel 
}: InsightCardProps) {
  const impactColor = riskLevel 
    ? COLORS.risk[riskLevel as keyof typeof COLORS.risk]
    : impact === "critical" 
      ? COLORS.risk.critical
      : impact === "high" 
        ? COLORS.risk.high
        : impact === "medium" 
          ? COLORS.risk.moderate
          : COLORS.risk.low;

  const impactBg = riskLevel
    ? COLORS.riskBg[riskLevel as keyof typeof COLORS.riskBg]
    : impact === "critical"
      ? COLORS.riskBg.critical
      : impact === "high"
        ? COLORS.riskBg.high
        : impact === "medium"
          ? COLORS.riskBg.moderate
          : COLORS.riskBg.low;

  return (
    <div className="insight-card">
      <span className="insight-card-number" style={{ color: impactColor }}>
        {number}
      </span>
      <h3 className="insight-card-title">{title}</h3>
      <p className="insight-card-description">{description}</p>
      {(impact || riskLevel) && (
        <span 
          className="insight-card-impact"
          style={{
            backgroundColor: impactBg,
            borderColor: impactColor + '33',
            color: impactColor,
          }}
        >
          {riskLevel ? riskLevel.toUpperCase() : impact.toUpperCase()}
        </span>
      )}
    </div>
  );
}
