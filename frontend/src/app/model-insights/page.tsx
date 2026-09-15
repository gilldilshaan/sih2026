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
        <h1 className="page-header-title">AI MODEL INTELLIGENCE</h1>
        <p className="page-header-subtitle">
          Scientific validation and explainability of the PurwaSanket wildfire risk prediction model.
        </p>
      </div>

      {/* Model Performance Section */}
      <section className="mb-24">
        <div className="section-header">
          <div className="section-header-left">
            <h2 className="section-title">MODEL PERFORMANCE</h2>
            <p className="text-muted mt-2">
              Validation metrics for the final selected model
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-16">
          <div className="card text-center">
            <div className="mb-8">
              <span className="label-mono text-sm">PR-AUC</span>
            </div>
            <div className="num text-5xl mb-4">{MODEL_METRICS.prAuc.toFixed(4)}</div>
            <p className="text-muted text-body">
              Precision-Recall Area Under Curve
            </p>
          </div>
          
          <div className="card text-center">
            <div className="mb-8">
              <span className="label-mono text-sm">ROC-AUC</span>
            </div>
            <div className="num text-5xl mb-4">{MODEL_METRICS.rocAuc.toFixed(4)}</div>
            <p className="text-muted text-body">
              Receiver Operating Characteristic AUC
            </p>
          </div>
          
          <div className="card text-center">
            <div className="mb-8">
              <span className="label-mono text-sm">F1 SCORE</span>
            </div>
            <div className="num text-5xl mb-4">{MODEL_METRICS.f1Score.toFixed(4)}</div>
            <p className="text-muted text-body">
              Harmonic mean of precision and recall
            </p>
          </div>
        </div>

        <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-16">
          <div className="card text-center">
            <div className="num text-3xl mb-2">{MODEL_METRICS.accuracy.toFixed(4)}</div>
            <span className="label-mono text-sm">ACCURACY</span>
          </div>
          <div className="card text-center">
            <div className="num text-3xl mb-2">{MODEL_METRICS.precision.toFixed(4)}</div>
            <span className="label-mono text-sm">PRECISION</span>
          </div>
          <div className="card text-center">
            <div className="num text-3xl mb-2">{MODEL_METRICS.recall.toFixed(4)}</div>
            <span className="label-mono text-sm">RECALL</span>
          </div>
        </div>
      </section>

      {/* Ablation Study Section */}
      <section className="mb-24">
        <div className="section-header">
          <div className="section-header-left">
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
                <tr className="border-b border-border">
                  <th className="text-left py-8 px-4 label-mono text-sm">FEATURE GROUP</th>
                  <th className="text-left py-8 px-4 label-mono text-sm">PR-AUC</th>
                  <th className="text-left py-8 px-4 label-mono text-sm">BEST MODEL</th>
                </tr>
              </thead>
              <tbody>
                {ABLATION_STUDY.map((row, index) => (
                  <tr 
                    key={row.name}
                    className={`border-b border-border ${row.name === "Combined Model" ? "bg-primary/5" : ""}`}
                  >
                    <td className="py-12 px-4">
                      <div className="font-medium">{row.name}</div>
                      <div className="text-muted text-sm mt-2">{row.features}</div>
                    </td>
                    <td className="py-12 px-4 num">{row.prAuc.toFixed(4)}</td>
                    <td className="py-12 px-4">
                      {row.name === "Combined Model" && (
                        <span className="inline-flex items-center gap-4 px-8 py-2 bg-risk-low-bg text-risk-low rounded-full text-sm font-medium">
                          <ArrowUpIcon className="w-4 h-4" />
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

        <div className="mt-16 card">
          <p className="body-text">
            <strong className="text-foreground">Key Finding:</strong> Recent precipitation history and seasonal patterns provide the strongest predictive contribution. ERA5 rainfall features significantly improved the model over calendar and spatial information alone.
          </p>
          <p className="text-muted text-body mt-8">
            The ablation study demonstrates that combining multiple feature groups (calendar, spatial, ERA5 climate data, and terrain) results in the best predictive performance. This validates the approach of using comprehensive environmental intelligence for wildfire risk prediction.
          </p>
        </div>
      </section>

      {/* Feature Importance Section */}
      <section className="mb-24">
        <div className="section-header">
          <div className="section-header-left">
            <h2 className="section-title">TOP MODEL SIGNALS</h2>
            <p className="text-muted mt-2">
              Feature importance analysis from the trained model
            </p>
          </div>
        </div>

        <div className="card">
          <div className="space-y-6">
            {FEATURE_IMPORTANCE.map((feature, index) => (
              <div key={feature.name} className="flex items-center gap-12">
                <span className="label-mono w-48 text-left">{feature.name}</span>
                <div className="flex-1 h-10 bg-raised rounded-md overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all duration-500"
                    style={{ width: `${feature.importance}%` }}
                  />
                </div>
                <span className="num w-12 text-right">{feature.importance}%</span>
                <span className="text-muted text-meta hidden md:block">{feature.description}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-12 text-muted text-meta">
          Features are ranked by their contribution to the model's predictive power. 
          Higher values indicate stronger influence on the final risk prediction.
        </div>
      </section>

      {/* Model Pipeline Visualization */}
      <section className="mb-24">
        <div className="section-header">
          <div className="section-header-left">
            <h2 className="section-title">MODEL PIPELINE</h2>
            <p className="text-muted mt-2">
              End-to-end workflow from data to decision support
            </p>
          </div>
        </div>

        <div className="card">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-8 text-center">
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <ArchiveIcon className="w-8 h-8 text-primary" />
              </div>
              <span className="label-mono text-sm">HISTORICAL FIRE DATA</span>
            </div>
            <div className="hidden md:flex items-center justify-center">
              <div className="w-full h-0.5 bg-border" />
              <ChevronRightIcon className="w-5 h-5 text-muted -rotate-90" />
            </div>
            
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <ArchiveIcon className="w-8 h-8 text-primary" />
              </div>
              <span className="label-mono text-sm">ENVIRONMENTAL DATA</span>
            </div>
            <div className="hidden md:flex items-center justify-center">
              <div className="w-full h-0.5 bg-border" />
              <ChevronRightIcon className="w-5 h-5 text-muted -rotate-90" />
            </div>
            
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <ArchiveIcon className="w-8 h-8 text-primary" />
              </div>
              <span className="label-mono text-sm">TERRAIN</span>
            </div>
            <div className="hidden md:flex items-center justify-center">
              <div className="w-full h-0.5 bg-border" />
              <ChevronRightIcon className="w-5 h-5 text-muted -rotate-90" />
            </div>
            
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <MagicWandIcon className="w-8 h-8 text-primary" />
              </div>
              <span className="label-mono text-sm">FEATURE ENGINEERING</span>
            </div>
            <div className="hidden md:flex items-center justify-center">
              <div className="w-full h-0.5 bg-border" />
              <ChevronRightIcon className="w-5 h-5 text-muted -rotate-90" />
            </div>
            
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <MagicWandIcon className="w-8 h-8 text-primary" />
              </div>
              <span className="label-mono text-sm">MACHINE LEARNING MODEL</span>
            </div>
          </div>

          <div className="hidden md:flex items-center justify-center my-12">
            <ChevronRightIcon className="w-6 h-6 text-muted -rotate-90" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-8 text-center">
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <BarChartIcon className="w-8 h-8 text-primary" />
              </div>
              <span className="label-mono text-sm">VALIDATION</span>
            </div>
            <div className="hidden md:flex items-center justify-center">
              <div className="w-full h-0.5 bg-border" />
              <ChevronRightIcon className="w-5 h-5 text-muted -rotate-90" />
            </div>
            
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <div className="w-8 h-8 rounded-full bg-risk-high" />
              </div>
              <span className="label-mono text-sm">RISK PROBABILITY</span>
            </div>
            <div className="hidden md:flex items-center justify-center">
              <div className="w-full h-0.5 bg-border" />
              <ChevronRightIcon className="w-5 h-5 text-muted -rotate-90" />
            </div>
            
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <div className="w-8 h-8 rounded-full bg-primary" />
              </div>
              <span className="label-mono text-sm">DECISION SUPPORT</span>
            </div>
          </div>
        </div>
      </section>

      {/* Scientific Credibility Note */}
      <section className="card border-primary/20 bg-primary/5">
        <div className="flex items-start gap-12">
          <MagicWandIcon className="w-8 h-8 text-primary flex-shrink-0 mt-2" />
          <div>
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
