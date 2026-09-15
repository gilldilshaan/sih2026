/*
 * SentinelGrid flood edge node — runs the EXACT trained model
 *
 * Model: flood-stage-exceedance-v2.0
 *   sklearn.ensemble.GradientBoostingClassifier  150 x (max_depth=3)
 *   transpiled to C (flood_model_data.c) by ml/esp32_transpile.py
 * Input: 34 features in the exact training order (flood_features.c)
 * Output: P(stage(t+6h) >= station P98 threshold); risk bands + local alert
 *
 * Build: Arduino IDE (esp32 core). A boards.txt-agnostic skeleton —
 *   wiring table in esp32/README.md.
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <time.h>

#include "flood_model.h"
#include "flood_features.h"

/* ── Wi-Fi / backend ──────────────────────────────────────────────────── */
#define WIFI_SSID      "your-ssid"
#define WIFI_PASS      "your-password"
#define BACKEND_HOST   "http://192.168.1.50:8000/v1/ingest/telemetry"
#define NODE_ID        "JH-FLD-001"

/* ── local station (gauge) geometry ────────────────────────────────────── */
#define GAUGE_ZERO_M  0.0f   /* RL of zero gauge (m above MSL) — e.g. Jamshedpur */

/* ── local alert pins ──────────────────────────────────────────────────── */
#define PIN_RED_LED    2
#define PIN_BUZZER     4

/* ── sensor wiring (see esp32/README.md) ──────────────────────────────── */
#define PIN_WL_TRIG    13
#define PIN_WL_ECHO    12

static FldHistory g_hist;
static int32_t g_last_model_hour = FLD_NONE_HR;

/* ── 1. sensors ───────────────────────────────────────────────────────── */
static void setup_sensors(void)
{
    pinMode(PIN_WL_TRIG, OUTPUT);
    pinMode(PIN_WL_ECHO, INPUT);
    pinMode(PIN_RED_LED, OUTPUT);
    pinMode(PIN_BUZZER, OUTPUT);
    digitalWrite(PIN_RED_LED, LOW);
    digitalWrite(PIN_BUZZER, LOW);
}

static float read_water_level_metres(void)
{
    /* Ultrasonic (JSNSR04T / HC-SR04): distance to water surface.
       stage = (sensor baseline height) - measured_distance - GAUGE_ZERO_M.
       Returns the stage in metres above gauge zero (same frame as CWC). */
    digitalWrite(PIN_WL_TRIG, LOW);
    delayMicroseconds(2);
    digitalWrite(PIN_WL_TRIG, HIGH);
    delayMicroseconds(10);
    digitalWrite(PIN_WL_TRIG, LOW);
    long us = pulseIn(PIN_WL_ECHO, HIGH, 30000L);
    if (us <= 0) return NAN;                 /* sensor fault -> missing hour */
    float dist_m = us * 0.0001715f;          /* speed of sound, metres */
    const float baseline_m = 5.0f;           /* sensor height above low-water */
    return (baseline_m - dist_m) - GAUGE_ZERO_M;
}

static float read_rainfall_mm_h(void)
{
    /* Tipping bucket: count tips since last hour (0.2 mm per tip) and
       divide by elapsed hours. Attach the counter ISR before loop(). */
    static uint16_t tips = 0;
    static uint32_t last_tips = 0;
    uint16_t delta = tips - last_tips;
    last_tips = tips;
    return (float)delta * 0.2f;              /* mm accumulated this hour */
}

/* ── 2. main device loop ──────────────────────────────────────────────── */
void setup()
{
    Serial.begin(115200);
    Serial.printf("[boot] model v2.0 | %d trees | %d features\n",
                  FLD_N_TREES, FLD_N_FEATURES);
    setup_sensors();
    WiFi.begin(WIFI_SSID, WIFI_PASS);
    int tries = 0;
    while (WiFi.status() != WL_CONNECTED && tries++ < 40) { delay(500); }
    Serial.printf("[net] status=%d ip=%s\n", WiFi.status(),
                  WiFi.localIP().toString().c_str());
    configTime(0, 0, "pool.ntp.org", "time.google.com");
    while (time(nullptr) < 100000) { delay(500); } /* wait for valid epoch */
    Serial.println("[time] synced");
    fld_history_reset(&g_hist);
}

void loop()
{
    time_t now = time(nullptr);
    if (now < 100000) { delay(1000); return; }

    /* hourly slot for the current wall-clock hour */
    int32_t epoch_hour = (int32_t)((now / 3600) * 3600);
    float stage = read_water_level_metres();
    float rain = read_rainfall_mm_h();
    fld_history_push(&g_hist, epoch_hour, stage, rain);

    /* run the model once per new hour, ending at the current time */
    if ((int32_t)(now / 3600) == g_last_model_hour) { delay(60000); return; }
    g_last_model_hour = (int32_t)(now / 3600);

    /* ── 3. preprocessing + 4. input tensor + 5. inference ──────────────── */
    float x[FLD_N_FEATURES];
    if (fld_compute_features(&g_hist, x) != 0) {
        Serial.println("[model] no history yet");
        delay(60000);
        return;
    }
    float proba = flood_model_predict_proba(x);      /* 6. output tensor */
    int level = flood_model_risk_level(proba);       /* 7. risk level    */
    int event = flood_model_event(proba);

    Serial.printf("[model] p=%.4f event=%d risk=%d\n", proba, event, level);

    /* ── 8. local alert ─────────────────────────────────────────────────── */
    bool alert = event;                            /* any HIGH_WATER_EVENT */
    digitalWrite(PIN_RED_LED, alert ? HIGH : LOW);
    if (alert) {
        tone(PIN_BUZZER, level >= 2 ? 2000 : 1000, 300);
    }

    /* ── 9. optional publish to the dashboard/backend ───────────────────── */
    static uint32_t boot_hour = 0;
    boot_hour++;
    if (WiFi.status() == WL_CONNECTED && (event || boot_hour % 24 == 0)) {
        HTTPClient http;
        http.begin(BACKEND_HOST);
        http.addHeader("Content-Type", "application/json");
        char body[512];
        snprintf(body, sizeof(body),
                 "{\"node_id\":\"%s\",\"sensors\":{\"water_level\":%.3f,"
                 "\"rainfall\":%.3f},\"recent\":[],\"location\":{\"lat\":22.8156,"
                 "\"lng\":86.2161}}",
                 NODE_ID, (double)(stage + GAUGE_ZERO_M), (double)rain);
        int code = http.POST(body);
        Serial.printf("[publish] http=%d\n", code);
        http.end();
    }

    delay(60000);
}