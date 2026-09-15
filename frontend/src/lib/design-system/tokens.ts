/**
 * PURWASANKET DESIGN SYSTEM
 * Wildfire Intelligence Platform
 * Design Tokens - TypeScript Configuration
 * 
 * Design Read: Dashboard/Product UI (Operate mode) for government/forest department users
 * Vibe: Calm, authoritative, geographic, operational, premium
 * Dials: DESIGN_VARIANCE: 5 | MOTION_INTENSITY: 4 | VISUAL_DENSITY: 5
 */

// ============================================
// RISK LEVEL CONFIGURATION
// Semantic colors representing risk severity
// ============================================

export type RiskLevel = 'low' | 'moderate' | 'high' | 'critical';

export interface RiskLevelConfig {
  id: RiskLevel;
  label: string;
  description: string;
  icon: string;
  color: string;
  bgColor: string;
  glow: string;
  borderColor: string;
  threshold: number;
  shortLabel: string;
  severity: number; // 1-4 for ordering
}

export const RISK_LEVELS: Record<RiskLevel, RiskLevelConfig> = {
  low: {
    id: 'low',
    label: 'Low Risk',
    description: 'Minimal wildfire risk - Normal environmental conditions',
    icon: 'check',
    color: '#10B981', // Emerald-500 - Professional green
    bgColor: 'rgba(16, 185, 129, 0.10)',
    glow: 'rgba(16, 185, 129, 0.25)',
    borderColor: 'rgba(16, 185, 129, 0.30)',
    threshold: 0,
    shortLabel: 'LOW',
    severity: 1,
  },
  moderate: {
    id: 'moderate',
    label: 'Moderate Risk',
    description: 'Elevated wildfire risk - Monitor conditions closely',
    icon: 'alert',
    color: '#F59E0B', // Amber-500 - Professional amber
    bgColor: 'rgba(245, 158, 11, 0.10)',
    glow: 'rgba(245, 158, 11, 0.25)',
    borderColor: 'rgba(245, 158, 11, 0.30)',
    threshold: 42,
    shortLabel: 'MODERATE',
    severity: 2,
  },
  high: {
    id: 'high',
    label: 'High Risk',
    description: 'Significant wildfire risk - Prepare response resources',
    icon: 'warning',
    color: '#EA580C', // Orange-600 - Professional orange
    bgColor: 'rgba(234, 88, 12, 0.10)',
    glow: 'rgba(234, 88, 12, 0.25)',
    borderColor: 'rgba(234, 88, 12, 0.30)',
    threshold: 70,
    shortLabel: 'HIGH',
    severity: 3,
  },
  critical: {
    id: 'critical',
    label: 'Critical Risk',
    description: 'Extreme wildfire risk - Immediate action required',
    icon: 'critical',
    color: '#DC2626', // Red-700 - Professional red (deeper than standard)
    bgColor: 'rgba(220, 38, 38, 0.10)',
    glow: 'rgba(220, 38, 38, 0.25)',
    borderColor: 'rgba(220, 38, 38, 0.30)',
    threshold: 85,
    shortLabel: 'CRITICAL',
    severity: 4,
  },
};

// Get risk level from score (0-100)
export function getRiskLevel(score: number): RiskLevel {
  if (score >= RISK_LEVELS.critical.threshold) return 'critical';
  if (score >= RISK_LEVELS.high.threshold) return 'high';
  if (score >= RISK_LEVELS.moderate.threshold) return 'moderate';
  return 'low';
}

// Get risk level config from score
export function getRiskLevelConfig(score: number): RiskLevelConfig {
  return RISK_LEVELS[getRiskLevel(score)];
}

// ============================================
// COLOR TOKENS
// Professional Environmental Intelligence Palette
// Base: Deep forest / charcoal backgrounds with neutral surfaces
// Accent: Muted sage green for primary actions (calm, authoritative)
// Risk: Semantic color scale (green → amber → orange → red)
// ============================================

export const COLORS = {
  // Backgrounds - Deep forest/charcoal scale
  background: '#0B1210',      // Deep charcoal (near-black)
  surface: '#111A17',         // Primary surface
  elevatedSurface: '#17221E', // Elevated surface for cards
  raised: '#1E2A26',         // Raised elements
  overlay: 'rgba(11, 18, 16, 0.85)', // Overlay background
  
  // Borders - Subtle and muted
  border: '#24332D',         // Standard border
  borderStrong: '#2D3A36',   // Stronger border
  borderSubtle: '#1D2532',  // Subtle border (legacy compatibility)
  line: '#232C3D',          // Connector lines
  
  // Text - Professional hierarchy
  foreground: '#F3F6F4',     // Primary text (off-white)
  foregroundSecondary: '#E8EBF1', // Secondary text
  foregroundTertiary: '#D1D5DB', // Tertiary text
  muted: '#9BA8A1',         // Muted text
  faint: '#6B7280',         // Very subtle text
  
  // Accent - Muted sage green (calm, authoritative)
  primary: '#4ADE80',           // Sage green base
  primarySoft: '#86EFAC',        // Lighter variant
  primaryGlow: 'rgba(74, 222, 128, 0.15)',
  primaryText: '#064E3B',        // Dark green for text on primary
  
  // Risk colors - Semantic meaning
  risk: {
    low: '#10B981',             // Emerald-500
    moderate: '#F59E0B',        // Amber-500
    high: '#EA580C',           // Orange-600
    critical: '#DC2626',       // Red-700
  },
  
  // Risk backgrounds
  riskBg: {
    low: 'rgba(16, 185, 129, 0.10)',
    moderate: 'rgba(245, 158, 11, 0.10)',
    high: 'rgba(234, 88, 12, 0.10)',
    critical: 'rgba(220, 38, 38, 0.10)',
  },
  
  // Risk borders
  riskBorder: {
    low: 'rgba(16, 185, 129, 0.30)',
    moderate: 'rgba(245, 158, 11, 0.30)',
    high: 'rgba(234, 88, 12, 0.30)',
    critical: 'rgba(220, 38, 38, 0.30)',
  },
  
  // Risk glows
  riskGlow: {
    low: 'rgba(16, 185, 129, 0.25)',
    moderate: 'rgba(245, 158, 11, 0.25)',
    high: 'rgba(234, 88, 12, 0.25)',
    critical: 'rgba(220, 38, 38, 0.25)',
  },
  
  // Status colors
  success: '#10B981',
  warning: '#F59E0B',
  error: '#DC2626',
  info: '#3B82F6',
  
  // Information background
  infoBg: 'rgba(59, 130, 246, 0.10)',
  
  // Legacy compatibility (map to new tokens)
  ok: '#10B981',
  warn: '#F59E0B',
  high: '#EA580C',
  crit: '#DC2626',
  panel: '#111A17',
};

// Corrected primary accent - Muted sage green
export const PRIMARY_ACCENT = {
  base: '#4ADE80',         // Sage green (muted, professional)
  soft: '#86EFAC',        // Lighter variant
  glow: 'rgba(74, 222, 128, 0.15)',
  text: '#064E3B',         // Dark green for text on primary
};

// Update COLORS.primary to use the sage green
COLORS.primary = PRIMARY_ACCENT.base;
COLORS.primarySoft = PRIMARY_ACCENT.soft;

// ============================================
// TYPOGRAPHY TOKENS
// ============================================

export const TYPOGRAPHY = {
  pageTitle: {
    size: '40px',
    weight: 700,
    letterSpacing: '-0.02em',
    lineHeight: '1.1',
  },
  sectionTitle: {
    size: '24px',
    weight: 600,
    letterSpacing: '-0.01em',
    lineHeight: '1.2',
  },
  cardHeading: {
    size: '16px',
    weight: 600,
    lineHeight: '1.3',
  },
  body: {
    size: '14px',
    weight: 400,
    lineHeight: '1.5',
  },
  bodyLarge: {
    size: '16px',
    weight: 400,
    lineHeight: '1.5',
  },
  meta: {
    size: '12px',
    weight: 500,
    letterSpacing: '0.02em',
    lineHeight: '1.4',
  },
  mono: {
    size: '14px',
    weight: 500,
  },
};

// ============================================
// SPACING TOKENS
// ============================================

export const SPACING = {
  4: '4px',
  8: '8px',
  12: '12px',
  16: '16px',
  20: '20px',
  24: '24px',
  32: '32px',
  40: '40px',
  48: '48px',
  64: '64px',
};

// ============================================
// BORDER RADII TOKENS
// ============================================

export const RADII = {
  sm: '6px',
  md: '10px',
  lg: '16px',
  xl: '20px',
  full: '9999px',
};

// ============================================
// CHART COLORS
// Professional data visualization palette
// ============================================

export const CHART_COLORS = [
  '#10B981', /* Emerald - Risk Low */
  '#F59E0B', /* Amber - Risk Moderate */
  '#EA580C', /* Orange - Risk High */
  '#DC2626', /* Red - Risk Critical */
  '#3B82F6', /* Blue - Info */
  '#8B5CF6', /* Violet */
  '#06B6D4', /* Cyan */
  '#64748B', /* Slate (neutral for comparison) */
];

// ============================================
// TRANSITIONS
// Smooth, natural motion curves
// ============================================

export const TRANSITIONS = {
  fast: '120ms cubic-bezier(0.4, 0, 0.2, 1)', /* Fast transitions */
  normal: '200ms cubic-bezier(0.4, 0, 0.2, 1)', /* Normal transitions */
  slow: '300ms cubic-bezier(0.4, 0, 0.2, 1)', /* Slow transitions */
  smooth: '400ms cubic-bezier(0.4, 0, 0.2, 1)', /* Smooth transitions */
  spring: '500ms cubic-bezier(0.34, 1.56, 0.64, 1)', /* Spring physics */
};

// ============================================
// SHADOW TOKENS
// ============================================

export const SHADOWS = {
  sm: '0 1px 2px rgba(11, 18, 16, 0.20)', /* Small shadow */
  md: '0 4px 6px rgba(11, 18, 16, 0.25)', /* Medium shadow */
  lg: '0 10px 24px rgba(11, 18, 16, 0.30)', /* Large shadow */
  xl: '0 20px 48px rgba(11, 18, 16, 0.35)', /* Extra large shadow */
  glow: {
    low: '0 0 16px rgba(16, 185, 129, 0.25)', /* Low risk glow */
    moderate: '0 0 16px rgba(245, 158, 11, 0.25)', /* Moderate risk glow */
    high: '0 0 16px rgba(234, 88, 12, 0.25)', /* High risk glow */
    critical: '0 0 16px rgba(220, 38, 38, 0.25)', /* Critical risk glow */
  },
  primary: '0 0 20px rgba(74, 222, 128, 0.15)', /* Primary glow */
};

// ============================================
// Z-INDEX TOKENS
// ============================================

export const Z_INDEX = {
  dropdown: 100,
  sticky: 200,
  modal: 300,
  tooltip: 400,
  notification: 500,
};

// ============================================
// NAVIGATION CONFIGURATION
// ============================================

export interface NavItem {
  href: string;
  label: string;
  icon: string;
  badge?: string;
}

export const NAVIGATION: NavItem[] = [
  { href: '/', label: 'Overview', icon: 'home' },
  { href: '/risk-map', label: 'Risk Map', icon: 'map' },
  { href: '/prediction', label: 'AI Prediction', icon: 'ai' },
  { href: '/analytics', label: 'Analytics', icon: 'analytics' },
  { href: '/alerts', label: 'Alerts', icon: 'alert' },
  { href: '/edge-intelligence', label: 'Edge Intelligence', icon: 'edge' },
  { href: '/model-insights', label: 'Model Insights', icon: 'model' },
  { href: '/architecture', label: 'About', icon: 'info' },
];

// ============================================
// SYSTEM STATUS
// ============================================

export interface SystemStatus {
  operational: boolean;
  lastUpdate: string;
  message: string;
}

export const SYSTEM_STATUS: SystemStatus = {
  operational: true,
  lastUpdate: '2 minutes ago',
  message: 'SYSTEM OPERATIONAL',
};
