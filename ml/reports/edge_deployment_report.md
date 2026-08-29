# Edge Deployment Report — gradient_boosting (flood-stage-exceedance-v2.0)

_Generated 2026-08-28 22:53 UTC._

| Aspect | Value |
| --- | --- |
| model.joblib | 204 KB |
| ONNX | present — ONNX parity check: max |p_onnx − p_sklearn| = 1.13e-07 over 2000 samples. |
| Features | 37 (median-imputed via preprocessor.joblib) |
| Latency | 0.00 ms per 1k rows (CPU, single core) |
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
INPUT : { "<feature>": value, ... }  — the 37 engineered hourly features
OUTPUT: { "hazard": "FLOOD", "risk_score": …, "severity": "…",
           "alert_triggered": …, "model_version": "…" }
```

Missing features raise a structured `missing_features` error; nothing is
fabricated.
