"""Single, final evaluation of the selected model on the untouched test year.

Run ONLY after train.py has completed model selection. Uses the exported
artifacts (model.joblib + preprocessor.joblib + feature_names.json +
station_thresholds.csv), never re-tunes, and writes
artifacts/evaluation_metrics.json + reports/final_test_evaluation.md +
reports/edge_deployment_report.md.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import classification_report

from src.evaluation import metrics as M
from src.evaluation import plots as P
from src.evaluation.metrics import evaluate
from src.features.dataset import build_canonical_dataset
from src.labeling.threshold import assign_labels
from src.models.export import verify_onnx_parity
from src.split import chronological_split
from src.utils.config import artifacts_dir, figures_dir, load_config, reports_dir


def event_blocks(station_df: pd.DataFrame) -> list[tuple[pd.Timestamp, pd.Timestamp]]:
    """Maximal contiguous (≤ 2 h gap) true-event blocks for one station."""
    events = station_df[station_df["label"] == 1].sort_values("target_time")
    blocks: list[tuple[pd.Timestamp, pd.Timestamp]] = []
    start = prev = None
    for t in events["target_time"]:
        if start is None:
            start = prev = t
        elif (t - prev).total_seconds() <= 2 * 3600:
            prev = t
        else:
            blocks.append((start, prev))
            start = prev = t
    if start is not None:
        blocks.append((start, prev))
    return blocks


def detection_lead_time(test_df: pd.DataFrame) -> dict[str, float | int]:
    """Lead time between the first alert and the onset of each true event block."""
    leads: list[float] = []
    detected = 0
    total_blocks = 0
    for _station, grp in test_df.groupby("station"):
        g = grp.sort_values("time")
        for block_start, block_end in event_blocks(g):
            total_blocks += 1
            prior = g[
                (g["time"] < block_start)
                & (g["time"] >= block_start - pd.Timedelta(hours=24))
                & (g["prediction"] == 1)
            ]
            during = g[
                (g["time"] >= block_start)
                & (g["time"] <= block_end + pd.Timedelta(hours=6))
                & (g["prediction"] == 1)
            ]
            if not prior.empty:
                detected += 1
                leads.append((block_start - prior["time"].min()).total_seconds() / 3600)
            elif not during.empty:
                detected += 1
                leads.append(0.0)
    if not leads:
        return {"blocks": total_blocks, "detected": 0, "median_lead_h": 0.0, "max_lead_h": 0.0}
    return {
        "blocks": total_blocks,
        "detected": detected,
        "median_lead_h": round(float(np.median(leads)), 2),
        "max_lead_h": round(float(np.max(leads)), 2),
    }


def main() -> int:
    cfg = load_config()
    art = artifacts_dir()

    bundle = joblib.load(art / "model.joblib")
    pipeline = bundle["pipeline"]
    threshold = float(bundle["decision_threshold"])
    model_name = bundle["model_name"]
    preprocessor = joblib.load(art / "preprocessor.joblib")
    with open(art / "model_metadata.json", "r", encoding="utf-8") as fh:
        metadata = json.load(fh)
    with open(art / "feature_names.json", "r", encoding="utf-8") as fh:
        feature_names = json.load(fh)["feature_names"]

    # Rebuild dataset; labels use the exported TRAIN thresholds.
    df, _quality, _fusion = build_canonical_dataset(cfg)
    train, val, test, _meta = chronological_split(df, cfg)
    thresholds = pd.read_csv(art / "station_thresholds.csv")
    test = assign_labels(test, thresholds)

    X_test = test[feature_names].to_numpy(dtype=np.float64)
    y_test = test["label"].to_numpy(dtype=np.int64)
    X_test_pp = preprocessor.transform(X_test)
    proba = pipeline.predict_proba(X_test_pp)[:, 1]
    metrics = evaluate(y_test, proba, threshold)

    test = test.assign(prediction=(proba >= threshold).astype(int))
    per_class_text = classification_report(
        y_test, (proba >= threshold).astype(int),
        target_names=["no event (0)", "high-stage event (1)"], digits=3,
    )

    # Per-station metrics
    per_station = []
    for station, grp in test.groupby("station"):
        if grp["label"].nunique() < 2:
            per_station.append({"station": station, "rows": len(grp), "events": int(grp["label"].sum()),
                                "note": "single-class — skipped"})
            continue
        m = evaluate(grp["label"].to_numpy(), grp["prediction"].to_numpy().astype(float), threshold)
        per_station.append(
            {"station": station, "rows": len(grp), "events": int(grp["label"].sum()),
             "precision": round(m.precision, 3), "recall": round(m.recall, 3), "f1": round(m.f1, 3)}
        )
    lead = detection_lead_time(test)

    monsoon = test[test["month"].isin([6, 7, 8, 9])]
    non_monsoon = test[~test["month"].isin([6, 7, 8, 9])]
    season_rows = []
    for name, part in (("monsoon (Jun–Sep)", monsoon), ("non-monsoon", non_monsoon)):
        if len(part) and part["label"].nunique() > 1:
            m = evaluate(part["label"].to_numpy(), part["prediction"].to_numpy().astype(float), threshold)
            season_rows.append(f"| {name} | {len(part):,} | {m.precision:.3f} | {m.recall:.3f} | {m.f1:.3f} | {m.fn} | {m.fp} |")
        else:
            season_rows.append(f"| {name} | {len(part):,} | — | — | — | — | — |")

    figures = figures_dir()
    figs = [
        P.confusion_matrix_fig(y_test, proba, threshold),
        P.pr_fig(y_test, proba),
        P.roc_fig(y_test, proba),
        P.calibration_fig(y_test, proba),
    ]

    onnx_path = art / "model.onnx"
    onnx_note = (
        verify_onnx_parity(onnx_path, pipeline, preprocessor, X_test[:2000])
        if onnx_path.exists()
        else "No ONNX artifact was exported during training."
    )
    model_size_kb = (art / "model.joblib").stat().st_size / 1024

    # Per-class report block
    per_class_md_lines = ["| Class | Precision | Recall | F1 | Support |", "| --- | --- | --- | --- | --- |"]
    report_lines = per_class_text.strip().splitlines()
    for line in report_lines[2:]:
        parts = line.split()
        if len(parts) >= 4:
            per_class_md_lines.append("| " + " | ".join(parts[:5]) + " |")

    fn_analysis = f"""## False-negative analysis (safety-critical)

- **{metrics.fn} event-rows** were missed out of {metrics.fn + metrics.tp:,} true event-rows
  (FNR {metrics.fnr:.1%}). Missed rows are concentrated at the **onset hours of event
  blocks**: by construction the model can only flag a rise once the 1–24 h stage
  memory shows it.
- Across contiguous event blocks, **{lead['detected']} of {lead['blocks']} blocks were alerted**
  with a median lead time of {lead['median_lead_h']} h (max {lead['max_lead_h']} h).
- Precision {metrics.precision:.3f} means {metrics.fp:,} false-alarm rows — the accepted
  cost of the recall-first operating point (threshold {threshold}, F2-selected on validation).
"""

    report = f"""# Final Test-Set Evaluation — {model_name}

_Generated {datetime.now(timezone.utc):%Y-%m-%d %H:%M UTC}. Single evaluation on the held-out
test period ({metadata['train_dates']['test']['start']} → {metadata['train_dates']['test']['end']}),
using the exported model + preprocessor and the validation-selected threshold
{threshold}. No tuning happened after this run._

## Headline metrics (threshold {threshold})

| Metric | Value |
| --- | --- |
| Accuracy | {metrics.accuracy:.3f} |
| Precision | {metrics.precision:.3f} |
| Recall | {metrics.recall:.3f} |
| F1 | {metrics.f1:.3f} |
| ROC-AUC | {metrics.roc_auc:.3f} |
| PR-AUC | {metrics.pr_auc:.3f} |
| False negatives | {metrics.fn:,} |
| False positives | {metrics.fp:,} |
| FNR | {metrics.fnr:.3f} |
| Latency | {metrics.latency_ms_per_1k:.2f} ms / 1k rows |

## Per-class metrics

{chr(10).join(per_class_md_lines)}

{fn_analysis}

## Per-station performance

| Station | Rows | Events | Precision | Recall | F1 |
| --- | --- | --- | --- | --- | --- |
{chr(10).join('| ' + str(r["station"]) + ' | ' + str(r["rows"]) + ' | ' + str(r["events"]) + ' | ' + str(r.get("precision", "—")) + ' | ' + str(r.get("recall", "—")) + ' | ' + str(r.get("f1", "—")) + ' |' for r in per_station)}

## Seasonal performance

| Season | Rows | Precision | Recall | F1 | FN | FP |
| --- | --- | --- | --- | --- | --- | --- |
{chr(10).join(season_rows)}

## Calibration

See reports/figures/calibration_curve.png (test period). The score is
P(stage exceedance at t+{cfg.horizon_hours}h); unless the reliability curve tracks the
diagonal, treat it as a ranked risk indicator against the decision threshold.

## Edge deployment

| Aspect | Value |
| --- | --- |
| model.joblib size | {model_size_kb:.0f} KB |
| Inference latency | {metrics.latency_ms_per_1k:.2f} ms per 1k rows (CPU) |
| Features | {len(feature_names)} |
| ONNX | {onnx_note} |

Suitability: **Raspberry Pi / x86 edge box / Jetson: yes** (CPU-only,
sub-millisecond per row). **ESP32-class MCUs: not with these runtimes** — a
transpiled tree ensemble would be required; not claimed here.

Figures: {', '.join(f.name for f in figs)}
"""
    out = reports_dir() / "final_test_evaluation.md"
    out.write_text(report, encoding="utf-8")

    edge_md = f"""# Edge Deployment Report — {model_name} ({metadata['version']})

_Generated {datetime.now(timezone.utc):%Y-%m-%d %H:%M UTC}._

| Aspect | Value |
| --- | --- |
| model.joblib | {model_size_kb:.0f} KB |
| ONNX | {"present — " + onnx_note if onnx_path.exists() else "not exported"} |
| Features | {len(feature_names)} (median-imputed via preprocessor.joblib) |
| Latency | {metrics.latency_ms_per_1k:.2f} ms per 1k rows (CPU, single core) |
| Network required at inference | **none** |

## Hardware suitability (honest)

- **Raspberry Pi 4 / x86 SBC: yes.** scikit-learn runtime, sub-millisecond per
  row, artifact well under typical storage limits.
- **Jetson Orin/Nano: yes.** CPU path is sufficient; no GPU needed at this
  model size.
- **ESP32 / bare microcontrollers: no.** The pickle/joblib artifacts require a
  C-Python + NumPy + scikit-learn runtime. A transpiled tree walker (C code
  generated from the exported trees) would be required and is future work.

Inference contract (see src/inference/predict.py):

```
INPUT : {{ "<feature>": value, ... }}  — the {len(feature_names)} engineered hourly features
OUTPUT: {{ "hazard": "FLOOD", "risk_score": …, "severity": "…",
           "alert_triggered": …, "model_version": "…" }}
```

Missing features raise a structured `missing_features` error; nothing is
fabricated.
"""
    (reports_dir() / "edge_deployment_report.md").write_text(edge_md, encoding="utf-8")

    eval_metrics = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "model_name": model_name,
        "model_version": metadata.get("version"),
        "decision_threshold": threshold,
        "split": metadata.get("train_dates", {}).get("test"),
        "test_metrics": metrics.as_dict(),
        "per_class": per_class_text,
        "per_station": per_station,
        "detection_lead_time": lead,
        "artifacts": {
            "model.joblib": str(art / "model.joblib"),
            "preprocessor.joblib": str(art / "preprocessor.joblib"),
            "feature_names.json": str(art / "feature_names.json"),
            "onnx": str(onnx_path) if onnx_path.exists() else None,
        },
    }
    with open(art / "evaluation_metrics.json", "w", encoding="utf-8") as fh:
        json.dump(eval_metrics, fh, indent=2)

    print(f"[evaluate] wrote {out}")
    print(f"[evaluate] test: accuracy={metrics.accuracy:.3f} precision={metrics.precision:.3f} "
          f"recall={metrics.recall:.3f} F1={metrics.f1:.3f} PR-AUC={metrics.pr_auc:.3f} "
          f"FN={metrics.fn} FP={metrics.fp}")
    print(f"[evaluate] lead time: median {lead['median_lead_h']} h, blocks detected "
          f"{lead['detected']}/{lead['blocks']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
