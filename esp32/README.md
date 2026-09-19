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
| Sensor layer | `src/flood_sensors.{h,c}` | Ultrasonic / DHT11 / rain / YF-S201 + hourly aggregation |
| Main node | `src/flood_esp32.ino` | Hourly aggregation → locked pipeline → local alert → telemetry |

The model pipeline (`flood_features.c`, `flood_model.c`, `flood_model_data.c`,
`flood_model_params.h`) is LOCKED — only `flood_sensors.*` and
`flood_esp32.ino` were touched in Phase 4. The transpile is lossless:
validated against `model.predict_proba`, and feature engineering mirrors
`backend/app/features.py` exactly (rolling windows with the same
`min_periods`, ddof=1 std, NaN-skipping aggregations, median imputation from
`preprocessor.joblib`).

## Phase 4 behaviour (offline-first)

- **Non-blocking networking** — `setup()`/`loop()` never wait on Wi-Fi/NTP.
  Local sensor→feature→model→LED/buzzer inference runs from boot with a
  monotonic fallback clock; NTP (or the ESP32 RTC) upgrades to UTC when
  available. Telemetry publishes only once a real UTC timestamp exists,
  otherwise frames are buffered (up to 4) and flushed on reconnect.
- **Hourly aggregation** — stage is sampled 4×/min and a slot stores the
  hour's MEAN (mirrors `resample('1h').mean()`); rain accumulates ISR tips
  folded in once per minute, and the hourly slot stores the hour's TOTAL mm.
  This fixes the Phase 3 skeleton bug where the rain slot captured only the
  last minute of tips.
- **`recent[]` history** — every publish attaches the last 168 hourly rows
  (the backend attaches them to the prediction feature window, so sustained
  corridors score properly instead of median-imputed cold starts).
- **One endpoint** — `POST /v1/ingest/telemetry` (backend/app/ingest.py).
  No second endpoint was created.

## Wiring (AUTHORITATIVE — resolves the GPIO4 conflict)

The hardware team runs the DHT11 on **GPIO4**, which the Phase 3 skeleton used
for the buzzer. Resolution: buzzer moved to **GPIO25**; GPIO4 is exclusively
the DHT11 data line. Adopted teammate pins: DHT11=4, TRIG=5, ECHO=18,
YF-S201=27.

| Pin | Function | Notes |
| --- | --- | --- |
| 4 | DHT11 data | needs 5–10 kΩ pull-up |
| 5 / 18 | Ultrasonic TRIG / ECHO | HC-SR04 ECHO → 5 V: level-shift to 3.3 V (resistor divider) or use JSNSR04T (3.3 V variant) |
| 27 | YF-S201 flow pulse | diagnostics only — datasheet K≈450 p/L, **UNcalibrated**, never discharge |
| 33 | Tipping-bucket rain pulse | **NOT wired on the bench**; designated input (see below) |
| 2 | Alert LED | onboard |
| 25 | Alert buzzer | moved from GPIO4 (DHT11 now owns GPIO4) |

Set `WIFI_SSID` / `WIFI_PASS` / `BACKEND_HOST` / `GAUGE_ZERO_M` at the top of
`flood_esp32.ino`.

## Calibration

| Constant | Default | Meaning / how to set |
| --- | --- | --- |
| `WL_SENSOR_BASELINE_M` | 1.0 | Face of the ultrasonic → reference low-water plane, metres. Set from the actual station/tank survey. |
| `GAUGE_ZERO_M` | 0.0 | Node zero plane → station datum, m above MSL. Must equal the station registry datum (e.g. 111.0 for Jamshedpur) so server-side `stage = water_level − datum` matches the node stage. |
| `RAIN_MM_PER_TIP` | 0.2 | **UNVERIFIED placeholder — MUST be calibrated** from the physical bucket (procedure below). Never deploy uncalibrated. |
| `RAIN_DEBOUNCE_US` | 50000 | Reed contact-bounce guard (50 ms). Raise for a sluggish contact. |
| `FLOW_PULSES_PER_L` | 450.0 | YF-S201 datasheet K; replace only with hydraulic calibration. |

- Stage frame: `stage = (baseline − distance) − GAUGE_ZERO_M`. Hourly slot
  stage = mean of 4-readings/minute over the hour.
- Telemetry `water_level` is sent as `stage + GAUGE_ZERO_M` (absolute m), the
  frame the backend contract expects (datum subtracted server-side). This is
  a **local gauge reading — it is NOT a CWC river stage** until surveyed.

## Rain gauge status (Phase 4 / 4A blocker)

The tipping bucket is **not connected to the bench**: with
`RAIN_SENSOR_PRESENT = 0` the hourly rain slot is pushed as **missing (NaN)**,
and the locked pipeline median-imputes the rainfall-derived features — exactly
the designed cold-start behaviour. Set the flag to `1` **only when the bucket
is physically wired**. We never substitute or fake a rainfall value, and the
full 34-feature sensor→model pipeline cannot be claimed while the gauge is
absent.

**Sensor-availability signalling.** Telemetry frames carry an additive `meta`
object (`firmware`, `rain_sensor` = `RAIN_SENSOR_PRESENT`, `clock`, `flow_pulses`).
The backend ignores unknown keys, so this is diagnostic-only: a `null`
`rainfall` reads explicitly as "sensor absent", never as 0 mm.

### Rain gauge electrical interface (Phase 4A)

- **Teammate ZIP carries NO bucket spec** (no model number, no wiring doc).
  The assumptions below are therefore marked **UNVERIFIED — confirm against
  the physical sensor before use**.
- Typical tipping buckets expose a **reed switch (normally-open contact)**:
  the switch briefly closes once per tip. GPIO33 reads it with the ESP32
  internal **pull-up** enabled (`INPUT_PULLUP`); the contact closure pulls the
  line low. If your bucket is normally-closed, invert the edge in
  `flood_sensors.c` (`RISING` → `FALLING`).
- An **external 4.7–10 kΩ pull-up is recommended** (the internal pull-up is
  weaker and noisier near long cables).
- **Debounce**: `RAIN_DEBOUNCE_US` (default 50 ms) in `flood_sensors.h`
  ignores trailing contact bounce. Increase it for a sluggish/magnetic reed;
  the ESP32 ISR runs only the tiny `sg_rain_tip()` (volatile counter + micros
  compare — no float, no Serial, no blocking). 5 V sensors need level-shifting
  to 3.3 V like the ultrasonic ECHO line.

### Pulse → mm relationship and calibration

**Do not deploy with the placeholder constant.** The teammate material defines
no calibration, so `RAIN_MM_PER_TIP` defaults to the common **0.2 mm/tip
assumption but is UNVERIFIED and MUST be calibrated** from the physical bucket:

1. Flash the node and open the Serial monitor. The 1 Hz `[beat]` line prints
   the live ISR tips counter: `rain_tips=<n>`.
2. Dose the bucket with a known volume of water `V` (ml) over a catch funnel
   area `A` (mm²). Count the tips `N` from `[beat]`.
3. `RAIN_MM_PER_TIP = (V / A) · 1000 / N`   (V/A = mm of water, ÷ tips).
   e.g. pour **0.1 mm** of water and count **4 tips** → `RAIN_MM_PER_TIP = 0.025`.
4. Set the calibrated value in `flood_sensors.h` and record it here.

### Hourly rainfall aggregation (Phase 4A)

- ISR `sg_rain_tip()` increments a **volatile counter** (debounced).
- Once per minute the loop folds the counter delta into the hour's
  accumulator via `sg_acc_transfer_rain()`.
- At the **hour boundary** the loop calls `sg_acc_transfer_rain()` **once
  more, immediately before `sg_acc_finish()`**, so tips that arrive in the
  final sub-minute are part of the COMPLETE hour total (never dropped, never
  double counted).
- The hourly slot stores the hour's **summed tips × `RAIN_MM_PER_TIP`** (mm).
  Protected by the simulation harness `esp32/test/rain_pulse_test.c`
  (`PYTEST: ml/tests/test_rain_pulse_host.py`), which asserts the 
  **last-minute-only regression stays fixed** (10+5+7 = 22 tips, not 7).

## Resource budget

| Item | Size |
| --- | --- |
| Tree data (flash) | ~30 KB |
| Median table (flash) | 136 B |
| Hourly history ring buffer (RAM) | 720 × 12 B ≈ 8.6 KB |
| Telemetry body (RAM, heap) | `RECENT_MAX × 90 + 2048` ≈ 17 KB, allocated at first publish |
| Feature vector | 136 B |
| Inference | 150 × 3 comparisons ≈ tens of µs |

## Validation (host parity — no Arduino toolchain needed)

```
python ml/esp32_transpile.py          # regenerate C from model.joblib
gcc -O2 -Iesp32/src -lm -o .build/parity_test.exe esp32/test/parity_test.c esp32/src/flood_model.c esp32/src/flood_model_data.c esp32/src/flood_features.c
python ml/esp32_parity_test.py         # Python (sklearn/pandas) vs C
```

Expect: max |p_python − p_C| < 1e-4, identical event/risk decisions on the
test vectors.

Rain pulse simulation (real `flood_sensors.c`, mocked micros timer):
```
gcc -DARDUINO -Wall -Wextra -Werror -Iesp32/test/arduino_shim -Iesp32/src -lm \
    -o .build/rain_pulse_test.exe esp32/test/rain_pulse_test.c esp32/src/flood_sensors.c
.build/rain_pulse_test.exe
```
Runs in the normal Python suite as `ml/tests/test_rain_pulse_host.py`.

## Proof status (honest)

| What | Status |
| --- | --- |
| Python feature/parity suite (40 tests) | PASS (no locked file modified) |
| Rainfall pulse simulation harness (1 extra test) | PASS (9 assertions) |
| Host-side C parity (gcc) | PASS — max feature diff 5.0e-05, max proba diff 1.6e-07, 0 risk mismatches, C ≈ 0.64 µs |
| ESP32 compile | **NOT verified here** — no arduino-cli/platformio on this machine; verify in Arduino IDE |
| On-device local inference (Wi-Fi off) | **NOT run** — no physical ESP32 present |
| Sensor→model→alert end-to-end | **NOT run** — bench has no rain gauge and no board |
| Rain gauge physical validation | **NOT run** — no bucket, `RAIN_MM_PER_TIP` uncalibrated |