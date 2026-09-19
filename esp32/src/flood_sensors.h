/*
 * SentinelGrid flood edge node — sensor abstraction layer
 *
 * Physically separate from the LOCKED feature/model pipeline
 * (flood_features.c / flood_model.c / flood_model_data.c). Nothing in here
 * feeds the model directly: the .ino aggregates raw readings into hourly
 * FldHistory slots, then the existing, validated C pipeline takes over.
 *
 * This file defines the AUTHORITATIVE ESP32 pin map. It resolves the
 * GPIO4 conflict between the old skeleton (buzzer) and the hardware team
 * (DHT11): the buzzer moves to GPIO25 so GPIO4 is exclusively the DHT11
 * data line. See esp32/README.md for wiring + level-shift caveats.
 */
#ifndef FLOOD_SENSORS_H
#define FLOOD_SENSORS_H

#include <stdbool.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

/* ── Authoritative pin map (wiring table in esp32/README.md) ─────────────
 * Hardware-team assignments (adopted): DHT11=4, TRIG=5, ECHO=18, YF-S201=27.
 * Our pins moved: buzzer 4->25 (GPIO4 is now DHT11); red LED stays 2.
 */
#define PIN_DHT11        4     /* DHT11 data                                          */
#define PIN_WL_TRIG      5     /* ultrasonic TRIG                                     */
#define PIN_WL_ECHO      18    /* ultrasonic ECHO (5 V on HC-SR04: LEVEL-SHIFT!)      */
#define PIN_YFS201       27    /* YF-S201 flow pulse (UNcalibrated prototype only)    */
#define PIN_RAIN_BUCKET  33    /* tipping bucket pulse (designated; NOT wired on bench) */
#define PIN_RED_LED      2     /* alert LED (onboard)                                 */
#define PIN_BUZZER       25    /* alert buzzer (MOVED: GPIO4 now hosts the DHT11)     */

/* ── Calibration constants (edit from the station survey; see README) ───── */
#define WL_SENSOR_BASELINE_M   1.0f   /* distance from sensor face down to the
                                         reference low-water plane, metres        */
#define GAUGE_ZERO_M           0.0f   /* node reference plane -> station datum,
                                         metres above MSL. Must equal the station
                                         registry datum (e.g. 111.0 for Jamshedpur)
                                         so server-side stage = node stage.       */
#define RAIN_MM_PER_TIP        0.2f   /* UNVERIFIED PLACEHOLDER — must be calibrated
                                         from the physical bucket (see README
                                         "Rain gauge calibration"). The teammate ZIP
                                         carries no bucket spec, so this value is an
                                         ASSUMED default, never a stated spec.       */
#define RAIN_DEBOUNCE_US       50000UL /* reed contact-bounce guard (50 ms). Make it
                                         larger for a sluggish bucket; contacts that
                                         bounce longer than this would double-count. */
#define FLOW_PULSES_PER_L      450.0f /* YF-S201 datasheet pulses-per-litre (K);
                                         DO NOT treat as calibrated discharge    */

#define SAMPLES_PER_MIN        4      /* ultrasonic reads per minute               */
#define RECENT_MAX             168    /* hourly rows attached to telemetry `recent` */

/* One completed hourly slot, the thing the .ino pushes into FldHistory. */
typedef struct {
    float stage;    /* metres above gauge zero (node frame), NAN = missing   */
    float rain_mm;  /* total rainfall for the hour, mm; NAN = sensor absent  */
    float temp_c;   /* mean air temperature, °C; NAN = missing               */
    float rh_pct;   /* mean relative humidity, %; NAN = missing              */
} HourSlot;

/* Single-shot helpers ----------------------------------------------------- */
bool   sg_sensors_init(void);                 /* pinModes + ISR + DHT warm-up   */
float  sg_distance_m(void);                   /* one ultrasonic read (NAN fault) */
float  sg_stage_of(float dist_m);             /* (baseline - dist) - gauge_zero  */
int    sg_dht11_read(float *temp_c, float *rh_pct);   /* 0 = ok                  */

void     sg_rain_tips_reset(void);            /* re-arm the raining counter      */
void     sg_rain_tip(void);                   /* one bucket tip (= one rising edge;
                                                 called by the ISR; also the host
                                                 test-seam). Debounced + ISR-safe. */
uint32_t sg_rain_tips(void);                  /* total tips since boot (ISR)     */
uint32_t sg_flow_pulses(void);                /* YF-S201 pulses since boot (ISR) */

/* Hourly aggregation (mirrors backend resample('1h').mean(): slot stage =
 * MEAN of the hour's sub-samples, slot rain = SUM of the hour's tips.        */
void sg_acc_reset(void);
void sg_acc_sample_stage(float stage_m);      /* call ~4x/minute                */
void sg_acc_sample_env(float temp_c, float rh_pct);  /* call ~1x/minute         */
void sg_acc_transfer_rain(void);              /* fold ISR rain delta into hour  */
void sg_acc_finish(HourSlot *out);            /* mean stage, summed rain        */

#ifdef __cplusplus
}
#endif

#endif /* FLOOD_SENSORS_H */