/*
 * SentinelGrid flood edge node — sensor abstraction implementations.
 *
 * IMPORTANT: this module only digitizes/calibrates raw transducer readings
 * and aggregates them by hour. It NEVER touches the locked model/features
 * pipeline. Only flood_sensors.h's public API is consumed by the .ino.
 *
 * Compiles only in the Arduino ESP32 build (host parity runs exclude this
 * file). Outside a sketch build the implementations degrade to stubs so the
 * unit never breaks a plain `gcc -c`.
 */

#include "flood_sensors.h"

#include <math.h>
#include <stddef.h>

#if !defined(NAN)
#define NAN (0.0f / 0.0f)
#endif

#if defined(ARDUINO)

#include <Arduino.h>

/* ── pulse counters (ISR-safe, read from the loop only) ────────────────── */
static volatile uint32_t g_rain_tips = 0;
static volatile uint32_t g_flow_pulses = 0;

#if defined(ICACHE_RAM_ATTR)
#define SG_ISR ICACHE_RAM_ATTR
#else
#define SG_ISR
#endif

static SG_ISR void sg_flow_isr(void)
{
    g_flow_pulses++;
}

/* One counted bucket tip. Debounce + counter only — NO float, NO Serial, NO
   blocking here (interrupt context). Called by the rain ISR and exposed for
   the host-side pulse simulation harness (see esp32/test/rain_pulse_test.c).
   last-phase is a sentinel far in the past so the FIRST-EVER tip is always
   accepted (otherwise a tip within the first debounce window after boot
   would be silently dropped). */
static volatile uint32_t g_rain_last_us = UINT32_MAX - RAIN_DEBOUNCE_US;

void SG_ISR sg_rain_tip(void)
{
    uint32_t now = (uint32_t)micros();
    if ((uint32_t)(now - g_rain_last_us) < RAIN_DEBOUNCE_US) return;
    g_rain_last_us = now;
    g_rain_tips++;
}

static SG_ISR void sg_rain_isr(void)
{
    sg_rain_tip();
}

/* ── hourly accumulator (loop-context; ISR counters folded in via transfer) ─ */
typedef struct {
    uint32_t n_stage;
    double   sum_stage;
    uint32_t n_env;
    double   sum_t;
    double   sum_rh;
    uint32_t rain_total;
    uint32_t last_rain_counter;
} HourAcc;

static HourAcc g_acc;

bool sg_sensors_init(void)
{
    pinMode(PIN_WL_TRIG, OUTPUT);
    pinMode(PIN_WL_ECHO, INPUT);
    pinMode(PIN_RED_LED, OUTPUT);
    pinMode(PIN_BUZZER, OUTPUT);
    pinMode(PIN_DHT11, INPUT_PULLUP);
    pinMode(PIN_YFS201, INPUT_PULLUP);
    pinMode(PIN_RAIN_BUCKET, INPUT_PULLUP);
    digitalWrite(PIN_RED_LED, LOW);
    digitalWrite(PIN_BUZZER, LOW);

    g_rain_tips = 0;          /* NB: the storage, not the accessor sg_rain_tips() */
    g_flow_pulses = 0;
    attachInterrupt(digitalPinToInterrupt(PIN_RAIN_BUCKET), sg_rain_isr, RISING);
    attachInterrupt(digitalPinToInterrupt(PIN_YFS201), sg_flow_isr, RISING);
    sg_acc_reset();
    return true;
}

float sg_distance_m(void)
{
    /* Single HC-SR04 / JSNSR04T range read; NAN on no-echo timeout. */
    digitalWrite(PIN_WL_TRIG, LOW);
    delayMicroseconds(2);
    digitalWrite(PIN_WL_TRIG, HIGH);
    delayMicroseconds(10);
    digitalWrite(PIN_WL_TRIG, LOW);
    long us = pulseIn(PIN_WL_ECHO, HIGH, 40000L);   /* 40 ms timeout */
    if (us <= 0) return NAN;
    return (float)us * 0.0001715f;                  /* one-way sound path, m */
}

float sg_stage_of(float dist_m)
{
    return (WL_SENSOR_BASELINE_M - dist_m) - GAUGE_ZERO_M;
}

int sg_dht11_read(float *temp_c, float *rh_pct)
{
    /* Minimal single-wire DHT11 bit-bang (no third-party library needed).
       ~2.5 kHz, 40 data bits: RH int/frac, T int/frac, checksum. */
    if (temp_c == NULL || rh_pct == NULL) return -6;

    pinMode(PIN_DHT11, OUTPUT_OPEN_DRAIN);
    digitalWrite(PIN_DHT11, LOW);
    delay(20);                                    /* >18 ms start pulse     */
    pinMode(PIN_DHT11, INPUT_PULLUP);
    delayMicroseconds(40);

    unsigned long start = micros();
    while (digitalRead(PIN_DHT11) == LOW) {       /* sensor pulls low ~80 us  */
        if (micros() - start > 500L) return -1;
    }
    while (digitalRead(PIN_DHT11) == HIGH) {      /* then high ~80 us         */
        if (micros() - start > 500L) return -2;
    }

    uint8_t bits[5] = {0, 0, 0, 0, 0};
    for (int i = 0; i < 40; i++) {
        while (digitalRead(PIN_DHT11) == LOW) {   /* bit start               */
            if (micros() - start > 1500L) return -3;
        }
        unsigned long mark = micros();
        while (digitalRead(PIN_DHT11) == HIGH) {  /* high width encodes bit   */
            if (micros() - start > 1500L) return -4;
        }
        if ((micros() - mark) > 40L) {            /* >40 us => logic one      */
            bits[i / 8] |= (uint8_t)(1 << (7 - (i % 8)));
        }
    }

    if ((uint8_t)(bits[0] + bits[1] + bits[2] + bits[3]) != bits[4]) return -5;

    *rh_pct = (float)bits[0] + (float)bits[1] * 0.1f;
    *temp_c = (float)bits[2] + (float)bits[3] * 0.1f;
    return 0;
}

void sg_rain_tips_reset(void)
{
    g_rain_tips = 0;
}

uint32_t sg_rain_tips(void)
{
    return g_rain_tips;
}

uint32_t sg_flow_pulses(void)
{
    return g_flow_pulses;
}

/* ── hourly aggregation ────────────────────────────────────────────────── */
void sg_acc_reset(void)
{
    g_acc.n_stage = 0;
    g_acc.sum_stage = 0.0;
    g_acc.n_env = 0;
    g_acc.sum_t = 0.0;
    g_acc.sum_rh = 0.0;
    g_acc.rain_total = 0;
    g_acc.last_rain_counter = sg_rain_tips();   /* ignore tips before the hour */
}

void sg_acc_sample_stage(float stage_m)
{
    if (stage_m == stage_m) {                    /* NAN rejected */
        g_acc.n_stage++;
        g_acc.sum_stage += (double)stage_m;
    }
}

void sg_acc_sample_env(float temp_c, float rh_pct)
{
    if (temp_c != temp_c || rh_pct != rh_pct) return;
    g_acc.n_env++;
    g_acc.sum_t += (double)temp_c;
    g_acc.sum_rh += (double)rh_pct;
}

void sg_acc_transfer_rain(void)
{
    uint32_t now = sg_rain_tips();
    g_acc.rain_total += (now - g_acc.last_rain_counter);   /* wrap-safe delta */
    g_acc.last_rain_counter = now;
}

void sg_acc_finish(HourSlot *out)
{
    if (out == NULL) return;
    out->stage   = (g_acc.n_stage > 0) ? (float)(g_acc.sum_stage / (double)g_acc.n_stage) : NAN;
    out->rain_mm = (float)g_acc.rain_total * RAIN_MM_PER_TIP;
    out->temp_c  = (g_acc.n_env > 0) ? (float)(g_acc.sum_t / (double)g_acc.n_env) : NAN;
    out->rh_pct  = (g_acc.n_env > 0) ? (float)(g_acc.sum_rh / (double)g_acc.n_env) : NAN;
}

#else /* !ARDUINO — host-side stubs so a bare `gcc -c` never breaks. */

bool sg_sensors_init(void) { return false; }
float sg_distance_m(void) { return NAN; }
float sg_stage_of(float d) { (void)d; return NAN; }
int sg_dht11_read(float *t, float *r) { (void)t; (void)r; return -1; }
void sg_rain_tips_reset(void) {}
uint32_t sg_rain_tips(void) { return 0; }
uint32_t sg_flow_pulses(void) { return 0; }
void sg_acc_reset(void) {}
void sg_acc_sample_stage(float s) { (void)s; }
void sg_acc_sample_env(float t, float r) { (void)t; (void)r; }
void sg_acc_transfer_rain(void) {}
void sg_acc_finish(HourSlot *out)
{
    out->stage = NAN;
    out->rain_mm = NAN;
    out->temp_c = NAN;
    out->rh_pct = NAN;
}

#endif /* ARDUINO */