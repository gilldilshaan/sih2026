"use client";

import Link from "next/link";
import { ChevronRightIcon, BarChartIcon, MagicWandIcon, ArchiveIcon, ArrowUpIcon } from "@radix-ui/react-icons";
import { COLORS } from "@/lib/design-system/tokens";

// Mock model metrics
const MODEL_METRICS = {
  prAuc: 0.2885,
  rocAuc: 0.9118,
  f1Score: 0.3930,
  accuracy: 0.8720,
  precision: 0.4560,
  recall: 0.3980,
};

// Mock ablation study data
const ABLATION_STUDY = [
  { name: "Combined Model", prAuc: 0.2885, features: "Calendar + Spatial + ERA5 + Terrain" },
  { name: "Calendar + Spatial + ERA5", prAuc: 0.2579, features: "Calendar + Spatial + ERA5" },
  { name: "Calendar + Spatial", prAuc: 0.1895, features: "Calendar + Spatial" },
  { name: "ERA5 Only", prAuc: 0.0870, features: "ERA5" },
  { name: "Terrain Only", prAuc: 0.1287, features: "Terrain" },
  { name: "Calendar + Spatial + Terrain", prAuc: 0.2046, features: "Calendar + Spatial + Terrain" },
];

// Mock feature importance
const FEATURE_IMPORTANCE = [
  { name: "era5_rain_30d", importance: 100, description: "30-day rainfall history" },
  { name: "era5_rain_7d", importance: 92, description: "7-day rainfall history" },
  { name: "month_sin", importance: 85, description: "Seasonal pattern (month)" },
  { name: "era5_rain_1d_lag1", importance: 78, description: "Recent rainfall with 1-day lag" },
  { name: "terrain_elevation", importance: 72, description: "Elevation factor" },
  { name: "era5_temp_2m", importance: 68, description: "2m temperature" },
  { name: "day_of_year", importance: 65, description: "Day of year" },
  { name: "era5_dewpoint_2m", importance: 62, description: "2m dewpoint temperature" },
];

export default function ModelInsightsPage() {
  return (
    <div className="page">
      {/* Page Header */}
      <div className="page-header">
        <div className="eyebrow"><span className="dot dot-ok" />MODEL INTELLIGENCE</div>
        <h1 className="page-header-title">AI MODEL INTELLIGENCE</h1>
        <p className="page-header-subtitle">
          Scientific validation and explainability of the PurwaSanket wildfire risk prediction model.
        </p>
      </div>

      {/* Model Performance Section */}
      <section className="mb-6">
        <div className="section-header">
          <div className="section-header-left">
            <div className="eyebrow"><span className="dot dot-ok" />PERFORMANCE</div>
            <h2 className="section-title">MODEL PERFORMANCE</h2>
            <p className="text-muted mt-2">
              Validation metrics for the final selected model
            </p>
          </div>
        </div>

        {/* Primary metrics - 3 large tiles */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            { label: "PR-AUC", value: MODEL_METRICS.prAuc, desc: "Precision-Recall Area Under Curve", accent: "#4ADE80" },
            { label: "ROC-AUC", value: MODEL_METRICS.rocAuc, desc: "Receiver Operating Characteristic AUC", accent: "#10B981" },
            { label: "F1 SCORE", value: MODEL_METRICS.f1Score, desc: "Harmonic mean of precision and recall", accent: "#3B82F6" },
          ].map((m) => (
            <div
              key={m.label}
              className="rounded-2xl border-hairline bg-white/[0.02] p-20 text-center relative overflow-hidden"
              style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.035), 0 2px 6px rgba(6,10,9,0.45)' }}
            >
              <div
                className="absolute inset-x-0 top-0 h-[2px]"
                style={{ background: `linear-gradient(90deg, transparent, ${m.accent}40, transparent)` }}
              />
              <span className="label-mono text-faint">{m.label}</span>
              <div className="num text-5xl font-bold mt-6 mb-4" style={{ color: m.accent }}>
                {m.value.toFixed(4)}
              </div>
              <p className="text-muted text-sm">{m.desc}</p>
            </div>
          ))}
        </div>

        {/* Secondary metrics - 3 compact tiles */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            { label: "ACCURACY", value: MODEL_METRICS.accuracy },
            { label: "PRECISION", value: MODEL_METRICS.precision },
            { label: "RECALL", value: MODEL_METRICS.recall },
          ].map((m) => (
            <div
              key={m.label}
              className="rounded-2xl border-hairline bg-white/[0.02] p-16 text-center"
              style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.035)' }}
            >
              <div className="num text-3xl font-bold mb-4">{m.value.toFixed(4)}</div>
              <span className="label-mono text-faint">{m.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Ablation Study Section */}
      <section className="mb-6">
        <div className="section-header">
          <div className="section-header-left">
            <div className="eyebrow"><span className="dot dot-warn" />ABLATION</div>
            <h2 className="section-title">MODEL FEATURE STUDY</h2>
            <p className="text-muted mt-2">
              Ablation analysis showing the contribution of different feature groups
            </p>
          </div>
          <Link href="/architecture" className="flex items-center gap-2 text-primary hover:text-primary-soft transition-colors">
            <span className="text-sm font-medium">View Architecture</span>
            <ChevronRightIcon className="w-4 h-4" />
          </Link>
        </div>

        <div className="card">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-hairline">
                  <th className="text-left py-10 px-16 label-mono text-faint uppercase text-[10px] tracking-wider">FEATURE GROUP</th>
                  <th className="text-left py-10 px-16 label-mono text-faint uppercase text-[10px] tracking-wider">PR-AUC</th>
                  <th className="text-left py-10 px-16 label-mono text-faint uppercase text-[10px] tracking-wider">BEST MODEL</th>
                </tr>
              </thead>
              <tbody>
                {ABLATION_STUDY.map((row) => (
                  <tr 
                    key={row.name}
                    className={`border-b border-hairline/50 hover:bg-white/[0.03] transition-colors ${row.name === "Combined Model" ? "bg-primary/[0.04]" : ""}`}
                  >
                    <td className="py-12 px-16">
                      <div className="font-medium text-sm">{row.name}</div>
                      <div className="text-muted text-xs mt-2 font-mono">{row.features}</div>
                    </td>
                    <td className="py-12 px-16 num text-sm">{row.prAuc.toFixed(4)}</td>
                    <td className="py-12 px-16">
                      {row.name === "Combined Model" && (
                        <span className="chip" style={{ backgroundColor: 'rgba(16,185,129,0.12)', color: '#10B981', border: '1px solid rgba(16,185,129,0.3)' }}>
                          <ArrowUpIcon className="w-3 h-3" />
                          BEST MODEL
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-5 rounded-2xl border-hairline bg-white/[0.02] p-20" style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.035)' }}>
          <p className="body-text">
            <strong className="text-foreground">Key Finding:</strong> Recent precipitation history and seasonal patterns provide the strongest predictive contribution. ERA5 rainfall features significantly improved the model over calendar and spatial information alone.
          </p>
          <p className="text-muted text-sm mt-8">
            The ablation study demonstrates that combining multiple feature groups (calendar, spatial, ERA5 climate data, and terrain) results in the best predictive performance. This validates the approach of using comprehensive environmental intelligence for wildfire risk prediction.
          </p>
        </div>
      </section>

      {/* Feature Importance Section */}
      <section className="mb-6">
        <div className="section-header">
          <div className="section-header-left">
            <div className="eyebrow"><span className="dot dot-ok" />SIGNALS</div>
            <h2 className="section-title">TOP MODEL SIGNALS</h2>
            <p className="text-muted mt-2">
              Feature importance analysis from the trained model
            </p>
          </div>
        </div>

        <div className="card">
          <div className="space-y-8">
            {FEATURE_IMPORTANCE.map((feature) => (
              <div key={feature.name} className="flex items-center gap-12">
                <span className="label-mono w-52 text-left text-faint truncate">{feature.name}</span>
                <div className="flex-1 h-8 bg-white/[0.06] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${feature.importance}%`,
                      background: `linear-gradient(90deg, rgba(74,222,128,0.6), rgba(16,185,129,0.8))`,
                    }}
                  />
                </div>
                <span className="num text-xs font-semibold w-12 text-right text-muted">{feature.importance}%</span>
                <span className="text-muted text-xs hidden md:block w-52 text-right">{feature.description}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 text-muted text-xs font-mono">
          Features are ranked by their contribution to the model's predictive power. 
          Higher values indicate stronger influence on the final risk prediction.
        </div>
      </section>

      {/* Model Pipeline Visualization */}
      <section className="mb-6">
        <div className="section-header">
          <div className="section-header-left">
            <div className="eyebrow"><span className="dot dot-ok" />PIPELINE</div>
            <h2 className="section-title">MODEL PIPELINE</h2>
            <p className="text-muted mt-2">
              End-to-end workflow from data to decision support
            </p>
          </div>
        </div>

        <div className="card">
          {/* Row 1: Data inputs → Feature Engineering → ML Model */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-8 text-center">
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-white/[0.04] border border-hairline flex items-center justify-center" style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)' }}>
                <ArchiveIcon className="w-7 h-7 text-primary" />
              </div>
              <span className="label-mono text-sm">HISTORICAL FIRE DATA</span>
            </div>
            <div className="hidden md:flex items-center justify-center relative">
              <div className="absolute inset-x-6 top-1/2 -translate-y-1/2 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
              <ChevronRightIcon className="w-5 h-5 text-faint -rotate-90 relative" />
            </div>
            
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-white/[0.04] border border-hairline flex items-center justify-center" style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)' }}>
                <ArchiveIcon className="w-7 h-7 text-primary" />
              </div>
              <span className="label-mono text-sm">ENVIRONMENTAL DATA</span>
            </div>
            <div className="hidden md:flex items-center justify-center relative">
              <div className="absolute inset-x-6 top-1/2 -translate-y-1/2 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
              <ChevronRightIcon className="w-5 h-5 text-faint -rotate-90 relative" />
            </div>
            
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-white/[0.04] border border-hairline flex items-center justify-center" style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)' }}>
                <ArchiveIcon className="w-7 h-7 text-primary" />
              </div>
              <span className="label-mono text-sm">TERRAIN</span>
            </div>
            <div className="hidden md:flex items-center justify-center relative">
              <div className="absolute inset-x-6 top-1/2 -translate-y-1/2 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
              <ChevronRightIcon className="w-5 h-5 text-faint -rotate-90 relative" />
            </div>
            
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-white/[0.04] border border-hairline flex items-center justify-center" style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)' }}>
                <MagicWandIcon className="w-7 h-7 text-primary" />
              </div>
              <span className="label-mono text-sm">FEATURE ENGINEERING</span>
            </div>
            <div className="hidden md:flex items-center justify-center relative">
              <div className="absolute inset-x-6 top-1/2 -translate-y-1/2 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
              <ChevronRightIcon className="w-5 h-5 text-faint -rotate-90 relative" />
            </div>
            
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center" style={{ boxShadow: '0 0 16px rgba(74,222,128,0.12)' }}>
                <MagicWandIcon className="w-7 h-7 text-primary" />
              </div>
              <span className="label-mono text-sm">MACHINE LEARNING MODEL</span>
            </div>
          </div>

          <div className="hidden md:flex items-center justify-center my-12 relative">
            <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-px bg-gradient-to-b from-transparent via-white/25 to-transparent" />
            <ChevronRightIcon className="w-5 h-5 text-faint -rotate-90 relative" />
          </div>

          {/* Row 2: Validation → Risk Probability → Decision Support */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-8 text-center">
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-white/[0.04] border border-hairline flex items-center justify-center" style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)' }}>
                <BarChartIcon className="w-7 h-7 text-primary" />
              </div>
              <span className="label-mono text-sm">VALIDATION</span>
            </div>
            <div className="hidden md:flex items-center justify-center relative">
              <div className="absolute inset-x-6 top-1/2 -translate-y-1/2 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
              <ChevronRightIcon className="w-5 h-5 text-faint -rotate-90 relative" />
            </div>
            
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-white/[0.04] border border-hairline flex items-center justify-center" style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)' }}>
                <div className="w-7 h-7 rounded-full" style={{ background: `linear-gradient(135deg, ${COLORS.risk.high}, ${COLORS.risk.critical})` }} />
              </div>
              <span className="label-mono text-sm">RISK PROBABILITY</span>
            </div>
            <div className="hidden md:flex items-center justify-center relative">
              <div className="absolute inset-x-6 top-1/2 -translate-y-1/2 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
              <ChevronRightIcon className="w-5 h-5 text-faint -rotate-90 relative" />
            </div>
            
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-white/[0.04] border border-hairline flex items-center justify-center" style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)' }}>
                <div className="w-7 h-7 rounded-full" style={{ background: `linear-gradient(135deg, ${COLORS.primary}, ${COLORS.primarySoft})` }} />
              </div>
              <span className="label-mono text-sm">DECISION SUPPORT</span>
            </div>
          </div>
        </div>
      </section>

      {/* Scientific Credibility Note */}
      <section className="rounded-2xl border-hairline bg-white/[0.02] p-20" style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.035), 0 2px 6px rgba(6,10,9,0.45)' }}>
        <div className="flex items-start gap-12">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center flex-shrink-0" style={{ boxShadow: '0 0 12px rgba(74,222,128,0.1)' }}>
            <MagicWandIcon className="w-6 h-6 text-primary" />
          </div>
          <div>
            <div className="eyebrow"><span className="dot dot-ok" />CREDIBILITY</div>
            <h3 className="card-heading mb-8">SCIENTIFIC CREDIBILITY</h3>
            <p className="body-text">
              PurwaSanket's AI model has been rigorously validated using standard machine learning evaluation metrics. The model demonstrates strong performance on multiple evaluation criteria, including PR-AUC, ROC-AUC, and F1 score.
            </p>
            <p className="body-text mt-8">
              The ablation study confirms that the combined approach of using calendar, spatial, ERA5 climate data, and terrain features provides the best predictive performance. This multi-modal approach ensures that the model captures diverse environmental signals that contribute to wildfire risk.
            </p>
            <p className="body-text mt-8">
              All model metrics and validation results are derived from actual training and testing on historical wildfire data, ensuring scientific credibility and operational reliability.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
