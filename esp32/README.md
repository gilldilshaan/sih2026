# SentinelGrid ESP32 Edge Node

Runs the **exact trained flood production model**
(`flood-stage-exceedance-v2.0`, sklearn `GradientBoostingClassifier`,
150 × max_depth=3) directly on the ESP32 — no retraining, no neural network,
no TFLite.

## How it works

| Stage | File | What it does |
| --- | --- | --- |
| Tree data | `src/flood_model_data.c` | 150 decision trees (lossless transpile of `ml/artifacts/model.joblib`) |
| Tree inference | `src/flood_model.c` | `raw = INIT_RAW + 0.08·Σ tree(x)`; `proba = 1/(1+e^-raw)` |
| Preprocessing | `src/flood_features.c` | 34 features in exact training order + median imputation |
| Main node | `src/flood_esp32.ino` | Sensors → features → inference → risk → alert / MQTT / HTTP |

Generated from the trained model by:

```
python ml/esp32_transpile.py
```

The transpile is lossless: validated against `model.predict_proba`, and
feature engineering mirrors `backend/app/features.py` exactly (rolling
windows with the same `min_periods`, ddof=1 std, NaN-skipping
aggregations, median imputation from `preprocessor.joblib`).

## Decisions kept identical to training/inference

- 34 features, exact order (`ml/artifacts/feature_names.json`)
- No feature scaling (tree model)
- Median imputation with training-time medians
- Decision threshold `0.0470800987`
- Risk bands: LOW (< 2·thr), MEDIUM (0.094–0.35), HIGH (0.35–0.70), CRITICAL (≥ 0.70)
- `season = (month%12)//3`, `is_monsoon = month∈{6..9}`, dayofweek 0=Mon

## Resource budget

| Item | Size |
| --- | --- |
| Tree data (flash) | ~30 KB |
| Median table (flash) | 136 B |
| Hourly history ring buffer (RAM) | 720 × 12 B ≈ 8.6 KB |
| Feature vector | 136 B |
| Inference | 150 × 3 comparisons ≈ tens of µs |

## Wiring

| Pin | Sensor |
| --- | --- |
| 13 (TRIG) / 12 (ECHO) | Ultrasonic water-level (JSNSR04T / HC-SR04) |
| 2 | Red alert LED |
| 4 | Buzzer |
| 35 (optional) | Tipping-bucket rain counter (add ISR) |

Set `WIFI_SSID` / `WIFI_PASS` / `BACKEND_HOST` / `GAUGE_ZERO_M` at the top of
`flood_esp32.ino`.

## Validation (do this before flashing)

```
python ml/esp32_transpile.py          # regenerate C from model.joblib
gcc -O2 -Iesp32/src -lm -o .build/parity_test.exe esp32/test/parity_test.c esp32/src/flood_model.c esp32/src/flood_model_data.c esp32/src/flood_features.c
python ml/esp32_parity_test.py         # Python (sklearn/pandas) vs C
```

Expect: max |p_python − p_C| < 1e-4, identical event/risk decisions on the
test vectors.