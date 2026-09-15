"use client";

import { getRiskLevelConfig, COLORS } from "@/lib/design-system/tokens";
import { useMemo } from "react";

interface RiskIndicatorProps {
  score: number;
  size?: "small" | "medium" | "large";
  showLabel?: boolean;
  className?: string;
}

export function RiskIndicator({ 
  score, 
  size = "medium", 
  showLabel = false,
  className = ""
}: RiskIndicatorProps) {
  const config = useMemo(() => getRiskLevelConfig(score), [score]);
  
  const sizeClasses = {
    small: "w-8 h-8 text-xs",
    medium: "w-12 h-12 text-sm",
    large: "w-16 h-16 text-base",
  };

  // Get the color tokens from COLORS
  const color = COLORS.risk[config.id as keyof typeof COLORS.risk];
  const bgColor = COLORS.riskBg[config.id as keyof typeof COLORS.riskBg];
  const borderColor = COLORS.riskBorder[config.id as keyof typeof COLORS.riskBorder];

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div
        className={`risk-indicator ${sizeClasses[size]}`}
        style={{
          backgroundColor: bgColor,
          border: `2px solid ${borderColor}`,
          boxShadow: COLORS.riskGlow[config.id as keyof typeof COLORS.riskGlow],
        }}
        role="progressbar"
        aria-valuenow={score}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Risk level: ${config.label}`}
      >
        <span 
          className="risk-indicator-value" 
          style={{ color: config.id === 'critical' || config.id === 'high' ? '#0B1210' : '#F3F6F4' }}
        >
          {Math.round(score)}%
        </span>
      </div>
      {showLabel && (
        <span 
          className="label-mono text-xs"
          style={{ 
            color: config.id === 'critical' 
              ? COLORS.risk.critical 
              : config.id === 'high' 
                ? COLORS.risk.high 
                : config.id === 'moderate' 
                  ? COLORS.risk.moderate 
                  : COLORS.risk.low 
          }}
        >
          {config.shortLabel}
        </span>
      )}
    </div>
  );
}
