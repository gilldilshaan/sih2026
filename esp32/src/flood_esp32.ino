/*
 * SentinelGrid flood edge node — offline-first ESP32 firmware
 *
 * Model: flood-stage-exceedance-v2.0
 *   sklearn.ensemble.GradientBoostingClassifier  150 x (max_depth=3)
 *   transpiled to C (flood_model_data.c) by ml/esp32_transpile.py
 * Input: 34 features in the exact training order (flood_features.c)
 * Output: P(stage(t+6h) >= station P98 threshold); risk bands + local alert
 *
 * PHASE 4 design — what changed vs the Phase 3 skeleton:
 *   1. NON-BLOCKING networking. setup() and loop() never wait on Wi-Fi/NTP.
 *      Local sensor -> feature -> model -> LED/buzzer inference runs from
 *      boot with a monotonic fallback clock, even with no network at all.
 *      NTP (or the ESP32 RTC) upgrades the clock to wall-UTC when available;
 *      telemetry is only published once a real UTC timestamp exists.
 *   2. RAINFALL BUG FIXED. The old read_rainfall_mm_h() drained the ISR tip
 *      counter on every call (loop ran ~once/minute), so a slot got only the
 *      last minute's tips. Now the ISR counter is folded into the hour's
 *      accumulator once per minute and the hourly slot is the hour's TOTAL
 *      (mm) — matching the grid semantics of resample('1h') used by the
 *      authoritative feature builder.
 *   3. HOURLY AGGREGATION. Ultrasonic stage is sampled ~4x/minute; the
 *      hourly slot is the MEAN of those samples (resample('1h').mean()).
 *      The model runs once per completed hour, `recent` carries up to
 *      RECENT_MAX hourly rows so the backend scores with history.
 *   4. TELEMETRY BUFFERING. Frames that fail to send (or publish while
 *      offline) are kept in a small ring and flushed when the link returns.
 *   5. SENSOR ABSTRACTION. Raw transducers live in flood_sensors.{h,c};
 *      this sketch only consumes HourSlot + sg_*() APIs.
 *
 * HONESTY CONTRACT (prototype, NOT field deployment):
 *   - The tipping-bucket rain gauge is NOT wired on this bench. With
 *     RAIN_SENSOR_PRESENT = 0 the hourly rain slot is pushed as MISSING
 *     (NaN) and the 24 rainfall-derived features are median-imputed by the
 *     locked pipeline — exactly the designed cold-start behaviour. Flip the
 *     flag to 1 only when the bucket is actually connected. We never
 *     substitute/fake rainfall.
 *   - water_level is a LOCAL tank/bench gauge reading (m above the node's
 *     zero plane). GAUGE_ZERO_M must equal the station registry datum
 *     (e.g. 111.0 m for Jamshedpur) before server-side stage matches a real
 *     CWC stage. This is NOT a river stage value.
 *   - YF-S201 flow pulses are diagnostics only (datasheet K = 450 p/L,
 *     UNcalibrated). They never feed the model and are not called discharge.
 *
 * Build: Arduino IDE (esp32 core). Wiring + level-shift: esp32/README.md.
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <time.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "flood_sensors.h"
#include "flood_model.h"
#include "flood_features.h"

/* ── Wi-Fi / backend ──────────────────────────────────────────────────── */
#define WIFI_SSID       "your-ssid"
#define WIFI_PASS       "your-password"
/* LAN: point this at the ingest service (or a LAN gateway/port-forward).
   Local inference NEVER depends on this. */
#define BACKEND_HOST    "http://127.0.0.1:8001/v1/ingest/telemetry"
#define NODE_ID         "JH-FLD-001"
#define NODE_LAT        22.8156f
#define NODE_LNG        86.2161f

/* 1 = tipping bucket physically wired to PIN_RAIN_BUCKET. Bench = 0, so the
   rain feature stays honestly MISSING (median-imputed) until the gauge
   exists. Never set to 1 without hardware. */
#define RAIN_SENSOR_PRESENT 0

#define PENDING_MAX     4     /* telemetry frames buffered while offline    */
#define CLOCK_OK_EPOCH  1609459200 /* 2021-01-01T00:00:00Z: sane RTC/NTP    */
#define HOUR_SEC        3600

/* ── device state ──────────────────────────────────────────────────────── */
static FldHistory g_hist;
static int32_t    g_last_model_hour = FLD_NONE_HR;
static int32_t    g_epoch_hour   = FLD_NONE_HR; /* hour currently aggregating */
static time_t     g_fallback_epoch = 0;
static bool       g_have_wall      = false;
static const char *g_time_src      = "monotonic"; /* rtc | ntp | monotonic */

static char *g_pending[PENDING_MAX];
static int32_t g_pending_hour[PENDING_MAX];

static uint32_t g_t_last_sample = 0;
static uint32_t g_t_last_env    = 0;
static uint32_t g_t_last_tx     = 0;
static uint32_t g_t_last_net    = 0;
static uint32_t g_t_last_ntp    = 0;

/* ── time helpers ──────────────────────────────────────────────────────── */
static bool clock_valid(time_t t) { return t >= CLOCK_OK_EPOCH; }

static time_t now_sec(void)
{
    if (g_have_wall) return (time_t)time(nullptr);
    return (time_t)(g_fallback_epoch + (time_t)(millis() / 1000UL));
}

static void fmt_iso8601(time_t t, char *out, size_t cap)
{
    struct tm ti;
    gmtime_r(&t, &ti);
    strftime(out, cap, "%Y-%m-%dT%H:%M:%SZ", &ti);
}

/* ── JSON number: NaN -> "null" (backend rejects the literal string "nan") ─ */
static void json_num(double v, char *out, size_t cap)
{
    if (v != v) { snprintf(out, cap, "null"); return; }
    snprintf(out, cap, "%.4f", v);
}

/* ── telemetry: POST /v1/ingest/telemetry (existing backend contract) ──── */
static void compute_and_alert(int32_t hour)
{
    float x[FLD_N_FEATURES];
    if (fld_compute_features(&g_hist, x) != 0) {
        Serial.println("[model] not enough history yet");
        return;
    }
    float proba = flood_model_predict_proba(x);
    int   level = flood_model_risk_level(proba);
    int   event = flood_model_event(proba);

    /* local alert — fully offline, independent of backend */
    digitalWrite(PIN_RED_LED, event ? HIGH : LOW);
    if (event) tone(PIN_BUZZER, level >= 2 ? 2000 : 1000, 300);

    Serial.printf("[model] h=%d p=%.4f event=%d risk=%d\n", hour, proba, event, level);
}

static void publish_telemetry(int32_t hour, const HourSlot *slot)
{
    if (!g_have_wall) return;                    /* no honest UTC yet -> buffer later */
    if (WiFi.status() != WL_CONNECTED) return;

    uint32_t now_ms = millis();
    if (now_ms - g_t_last_tx < 1500) return;     /* throttle retries */
    g_t_last_tx = now_ms;

    static char *body = NULL;
    if (body == NULL) {
        body = (char *)malloc((size_t)RECENT_MAX * 90 + 2048);
        if (body == NULL) { Serial.println("[publish] out of memory"); return; }
    }
    const size_t cap = (size_t)RECENT_MAX * 90 + 2048;

    char iso_now[32], wl[16], rain[16], temp[16], rh[16];
    fmt_iso8601(now_sec(), iso_now, sizeof(iso_now));
    json_num((double)(slot->stage + GAUGE_ZERO_M), wl, sizeof(wl));
    json_num((double)slot->rain_mm, rain, sizeof(rain));
    json_num((double)slot->temp_c, temp, sizeof(temp));
    json_num((double)slot->rh_pct, rh, sizeof(rh));

    int n = snprintf(body, cap,
         "{\"node_id\":\"%s\",\"timestamp\":\"%s\","
         "\"location\":{\"lat\":%.4f,\"lng\":%.4f},"
         "\"sensors\":{\"water_level\":%s,\"rainfall\":%s,\"temperature\":%s,\"humidity\":%s},"
         /* additive diagnostics — backend ignores unknown keys; makes sensor
            availability explicit so a null `rainfall` is not mistaken for 0mm */
         "\"meta\":{\"firmware\":\"flood-esp32-v2.0\",\"rain_sensor\":%d,"
         "\"clock\":\"%s\",\"flow_pulses\":%lu},"
         "\"recent\":[",
         NODE_ID, iso_now, (double)NODE_LAT, (double)NODE_LNG, wl, rain, temp, rh,
         (int)RAIN_SENSOR_PRESENT, g_time_src, (unsigned long)sg_flow_pulses());

/* attach the buffered hourly history (oldest first, up to RECENT_MAX). */
    uint16_t from = (g_hist.n > (uint16_t)RECENT_MAX) ? (uint16_t)(g_hist.n - RECENT_MAX) : 0;
    bool have_recent = false;
    for (uint16_t i = from; i < g_hist.n; i++) {
        char iso_t[32], rwl[16], rr[16];
        fmt_iso8601((time_t)g_hist.data[i].epoch_hour, iso_t, sizeof(iso_t));
        json_num((double)(g_hist.data[i].stage + GAUGE_ZERO_M), rwl, sizeof(rwl));
        json_num((double)g_hist.data[i].rain, rr, sizeof(rr));
        int add = snprintf(body + n, cap - (size_t)n,
                           "{\"timestamp\":\"%s\",\"water_level\":%s,\"rainfall\":%s},",
                           iso_t, rwl, rr);
        if (add < 0 || (size_t)add >= cap - (size_t)n) break;   /* out of room */
        n += add;
        have_recent = true;
    }
    if (have_recent) n--;                     /* drop trailing comma */
    n += snprintf(body + n, cap - (size_t)n, "]}");

    HTTPClient http;
    http.begin(BACKEND_HOST);
    http.setTimeout(10000);
    http.addHeader("Content-Type", "application/json");
    int code = http.POST(body);
    Serial.printf("[publish] http=%d\n", code);
    http.end();
    if (code < 200 || code >= 300) {
        /* keep the frame for a later retry */
        static uint8_t q = 0;
        free(g_pending[q]);
        g_pending[q] = strdup(body);
        g_pending_hour[q] = hour;
        q = (q + 1) % PENDING_MAX;
    }
}

static void flush_pending(void)
{
    if (!g_have_wall || WiFi.status() != WL_CONNECTED) return;
    if (millis() - g_t_last_tx < 1500) return;

    for (int i = 0; i < PENDING_MAX; i++) {
        if (g_pending[i] == NULL) continue;
        HTTPClient http;
        http.begin(BACKEND_HOST);
        http.setTimeout(10000);
        http.addHeader("Content-Type", "application/json");
        int code = http.POST(g_pending[i]);
        http.end();
        if (code >= 200 && code < 300) {
            Serial.printf("[flush] http=%d\n", code);
            free(g_pending[i]);
            g_pending[i] = NULL;
        } else {
            break;                              /* retry later */
        }
    }
}

/* ── main device loop ──────────────────────────────────────────────────── */
void setup()
{
    Serial.begin(115200);
    delay(200);
    Serial.printf("[boot] model v2.0 | %d trees | %d features | rain=%d\n",
                  FLD_N_TREES, FLD_N_FEATURES, RAIN_SENSOR_PRESENT);

    sg_sensors_init();
    fld_history_reset(&g_hist);
    for (int i = 0; i < PENDING_MAX; i++) g_pending[i] = NULL;

    /* adopt RTC time if the ESP32 RTC survived a reset; else fall back to a
       monotonic clock and let NTP upgrade us later. NEVER block here. */
    g_fallback_epoch = clock_valid((time_t)time(nullptr)) ? (time_t)time(nullptr) : 0;
    g_have_wall = (g_fallback_epoch != 0);
    g_time_src = g_have_wall ? "rtc" : "monotonic";

    g_epoch_hour = (int32_t)((now_sec() / HOUR_SEC) * HOUR_SEC);

    /* Cold-start: one immediate sample so the model runs right away.
       The same-slot overwrite at the first hour boundary keeps this causal. */
    float d = sg_distance_m();
    float stage0 = sg_stage_of(d);
    HourSlot s0 = { stage0, RAIN_SENSOR_PRESENT ? 0.0f : NAN, NAN, NAN };
    fld_history_push(&g_hist, g_epoch_hour, s0.stage, s0.rain_mm);
    compute_and_alert(g_epoch_hour);    /* does NOT set the gate marker */

    WiFi.mode(WIFI_STA);
    WiFi.begin(WIFI_SSID, WIFI_PASS);           /* async — does not block */
    Serial.printf("[net] connecting to %s ...\n", WIFI_SSID);
}

void loop()
{
    uint32_t now_ms = millis();
    time_t   now    = now_sec();

    /* 1. non-blocking network housekeeping --------------------------------- */
    if (WiFi.status() != WL_CONNECTED) {
        if (now_ms - g_t_last_net > 10000) {
            g_t_last_net = now_ms;
            WiFi.begin(WIFI_SSID, WIFI_PASS);
        }
    } else if (!g_have_wall && now_ms - g_t_last_ntp > 30000) {
        g_t_last_ntp = now_ms;
        configTime(0, 0, "pool.ntp.org", "time.google.com");   /* async */
    }
    if (!g_have_wall && clock_valid((time_t)time(nullptr))) {
        g_have_wall = true;
        g_time_src = "ntp";
        Serial.println("[time] NTP sync OK");
    }

    /* 2. hour boundary -> finish aggregating the completed hour ------------ */
    int32_t cur_hour = (int32_t)((now / HOUR_SEC) * HOUR_SEC);
    if (g_epoch_hour != cur_hour) {
        sg_acc_transfer_rain();      /* fold in tips from the final sub-minute
                                        so the hour slot holds the COMPLETE total */
        HourSlot slot;
        sg_acc_finish(&slot);
        /* bench (no gauge): rain slot is MISSING, not a fabricated 0.0 */
        if (!RAIN_SENSOR_PRESENT) slot.rain_mm = NAN;
        fld_history_push(&g_hist, g_epoch_hour, slot.stage, slot.rain_mm);
        Serial.printf("[acc] hour=%d stage=%.3f rain=%.1f t=%.1f\n",
                      g_epoch_hour, (double)slot.stage, (double)slot.rain_mm,
                      (double)slot.temp_c);

        /* model runs once per completed hour; the boot cold-start run does
        not consume this gate, so the first finalized hour still scores. */
        if (g_epoch_hour != g_last_model_hour) {
            g_last_model_hour = g_epoch_hour;
            compute_and_alert(g_epoch_hour);
        }
        publish_telemetry(g_epoch_hour, &slot);

        sg_acc_reset();
        g_epoch_hour = cur_hour;
    }

    /* 3. mid-hour sampling ------------------------------------------------- */
    if (now_ms - g_t_last_sample >= (60000UL / SAMPLES_PER_MIN)) {
        g_t_last_sample = now_ms;
        float stage = sg_stage_of(sg_distance_m());
        sg_acc_sample_stage(stage);
    }
    if (now_ms - g_t_last_env >= 60000) {
        g_t_last_env = now_ms;
        float t = NAN, rh = NAN;
        if (sg_dht11_read(&t, &rh) == 0) {
            sg_acc_sample_env(t, rh);
        }
        sg_acc_transfer_rain();                 /* fold ISR tips into the hour */
    }

    /* 4. drain the retry queue when the link returns ------------------------ */
    flush_pending();

    if (now_ms - g_t_last_tx > 60000 && g_have_wall) {
        /* periodic 1 Hz status while idle (cheap); tips counter doubles as
           the operator's live readout when calibrating the bucket */
        Serial.printf("[beat] %lu epoch=%ld wifi=%d rain_tips=%lu flow_pulses=%lu\n",
                      (unsigned long)now, (long)g_epoch_hour, WiFi.status(),
                      (unsigned long)sg_rain_tips(), (unsigned long)sg_flow_pulses());
        g_t_last_tx = now_ms;
    }

    delay(250);
}