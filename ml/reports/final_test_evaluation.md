# Final Test-Set Evaluation — gradient_boosting

_Generated 2026-08-28 22:53 UTC. Single evaluation on the held-out
test period (2025-01-01 00:00:00 → 2025-12-31 14:00:00),
using the exported model + preprocessor and the validation-selected threshold
0.047080098731950626. No tuning happened after this run._

## Headline metrics (threshold 0.047080098731950626)

| Metric | Value |
| --- | --- |
| Accuracy | 0.601 |
| Precision | 0.496 |
| Recall | 0.925 |
| F1 | 0.646 |
| ROC-AUC | 0.801 |
| PR-AUC | 0.629 |
| False negatives | 510 |
| False positives | 6,390 |
| FNR | 0.075 |
| Latency | 0.00 ms / 1k rows |

## Per-class metrics

| Class | Precision | Recall | F1 | Support |
| --- | --- | --- | --- | --- |
| no | event | (0) | 0.890 | 0.392 |
| high-stage | event | (1) | 0.496 | 0.925 |
| macro | avg | 0.693 | 0.658 | 0.595 |
| weighted | avg | 0.735 | 0.601 | 0.584 |

## False-negative analysis (safety-critical)

- **510 event-rows** were missed out of 6,806 true event-rows
  (FNR 7.5%). Missed rows are concentrated at the **onset hours of event
  blocks**: by construction the model can only flag a rise once the 1–24 h stage
  memory shows it.
- Across contiguous event blocks, **467 of 475 blocks were alerted**
  with a median lead time of 24.0 h (max 24.0 h).
- Precision 0.496 means 6,390 false-alarm rows — the accepted
  cost of the recall-first operating point (threshold 0.047080098731950626, F2-selected on validation).


## Per-station performance

| Station | Rows | Events | Precision | Recall | F1 |
| --- | --- | --- | --- | --- | --- |
| Adityapur | 1073 | 0 | — | — | — |
| Balimundali | 4972 | 3922 | 0.854 | 0.988 | 0.916 |
| Fekoghat | 1928 | 163 | 0.095 | 0.767 | 0.17 |
| Jamshedpur | 1934 | 983 | 0.754 | 0.567 | 0.647 |
| Karkari Road Bridge | 4 | 0 | — | — | — |
| Mathani Road Bridge | 5458 | 1672 | 0.31 | 1.0 | 0.473 |
| Rajghat_1 | 1941 | 66 | 0.143 | 1.0 | 0.25 |

## Seasonal performance

| Season | Rows | Precision | Recall | F1 | FN | FP |
| --- | --- | --- | --- | --- | --- | --- |
| monsoon (Jun–Sep) | 4,009 | 0.800 | 1.000 | 0.889 | 0 | 800 |
| non-monsoon | 13,301 | 0.356 | 0.858 | 0.503 | 510 | 5590 |

## Calibration

See reports/figures/calibration_curve.png (test period). The score is
P(stage exceedance at t+6h); unless the reliability curve tracks the
diagonal, treat it as a ranked risk indicator against the decision threshold.

## Edge deployment

| Aspect | Value |
| --- | --- |
| model.joblib size | 204 KB |
| Inference latency | 0.00 ms per 1k rows (CPU) |
| Features | 37 |
| ONNX | ONNX parity check: max |p_onnx − p_sklearn| = 1.13e-07 over 2000 samples. |

Suitability: **Raspberry Pi / x86 edge box / Jetson: yes** (CPU-only,
sub-millisecond per row). **ESP32-class MCUs: not with these runtimes** — a
transpiled tree ensemble would be required; not claimed here.

Figures: confusion_matrix.png, pr_curve.png, roc_curve.png, calibration_curve.png
