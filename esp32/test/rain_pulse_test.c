/*
 * Host-side rainfall pulse simulation harness.
 *
 * Compiles the REAL flood_sensors.c (ARDUINO branch, micros() mocked by
 * arduino_shim/) and exercises the tipping-bucket path end-to-end:
 *
 *   bucket tip -> sg_rain_tip() (ISR path, debounced) -> sg_rain_tips()
 *   -> sg_acc_transfer_rain() per minute -> sg_acc_finish() hourly total
 *
 * It guards the exact regressions that matter for Phase 4/4A:
 *   1. Debonce coalesces back-to-back contact bounces (no double count).
 *   2. The hour accumulates ALL minutes (10+5+7=22), NOT only the last
 *      minute (the old read_rainfall_mm_h streak-drain bug).
 *   3. Tips arriving in the final sub-minute are folded by the
 *      transfer-at-finish call the .ino performs at the hour boundary
 *      (22 -> 25 with 3 final tips), and are never double counted.
 *   4. sg_acc_reset() excludes tips that preceded the hour.
 *
 * This is a SOFTWARE simulation only — it does not validate the physical
 * reed switch, its bounce time, or a real bucket's mm/tip.
 *
 * Build (from repo root):
 *   gcc -DARDUINO -Wall -Wextra -Werror \
 *       -Iesp32/test/arduino_shim -Iesp32/src -lm \
 *       -o .build/rain_pulse_test.exe \
 *       esp32/test/rain_pulse_test.c esp32/src/flood_sensors.c
 */

#include <stdio.h>
#include <math.h>

#include <Arduino.h>

unsigned long shim_micros_now = 0;

#include "flood_sensors.h"

#define RAIN_MM_PER_TIP_AS_FLOAT ((float)RAIN_MM_PER_TIP)

static int g_fails = 0;

static void check(int ok, const char *label)
{
    printf(ok ? "PASS  %s\n" : "FAIL  %s\n", label);
    if (!ok) g_fails++;
}

static void tip(unsigned long t)
{
    shim_micros_now = t;
    sg_rain_tip();
}

int main(void)
{
    unsigned long t = 0;
    sg_sensors_init();                 /* counters + accumulator armed */

    /* 1. debounce: two contacts within the window are ONE tip ------------ */
    tip(t);                            /* t = 0 */
    tip(t);                            /* still t = 0 (in window) */
    check(sg_rain_tips() == 1, "debounce coalesces back-to-back tips");

    /* spaced tips count individually ------------------------------------ */
    t = 100000UL; tip(t);
    t = 200000UL; tip(t);
    t = 300000UL; tip(t);              /* 1 + 3 = 4 tips total */
    check(sg_rain_tips() == 4, "spaced tips increment the counter");

    /* 2. per-minute accumulation -> one COMPLETE hourly total ------------ */
    sg_acc_reset();                    /* baseline at 4 tips */

    /* minute 1: 10 tips */
    for (int i = 0; i < 10; i++) { t += 100000UL; tip(t); }
    sg_acc_transfer_rain();
    HourSlot m1;
    sg_acc_finish(&m1);
    check(fabsf(m1.rain_mm - 10.0f * RAIN_MM_PER_TIP_AS_FLOAT) < 0.0005f,
          "hour total after minute 1 = 10 tips (not 10 mm; tips*mmPerTip)");

    /* minute 2: 5 tips */
    for (int i = 0; i < 5; i++) { t += 100000UL; tip(t); }
    sg_acc_transfer_rain();
    HourSlot m2;
    sg_acc_finish(&m2);
    check(fabsf(m2.rain_mm - 15.0f * RAIN_MM_PER_TIP_AS_FLOAT) < 0.0005f,
          "after minute 2 total = 15 tips -- the LAST-MINUTE-ONLY bug is absent");

    /* minute 3: 7 tips */
    for (int i = 0; i < 7; i++) { t += 100000UL; tip(t); }
    sg_acc_transfer_rain();
    HourSlot m3;
    sg_acc_finish(&m3);
    check(fabsf(m3.rain_mm - 22.0f * RAIN_MM_PER_TIP_AS_FLOAT) < 0.0005f,
          "after minute 3 total = 22 tips (10+5+7 accumulated)");

    /* 3. transfer-at-finish: final sub-minute tips join the hour --------- */
    t += 100000UL; tip(t);
    t += 100000UL; tip(t);
    t += 100000UL; tip(t);             /* 3 tips after the last transfer */

    sg_acc_finish(&m3);                /* WITHOUT the boundary transfer */
    check(fabsf(m3.rain_mm - 22.0f * RAIN_MM_PER_TIP_AS_FLOAT) < 0.0005f,
          "untranferred sub-minute tips not double counted (still 22 before transfer)");

    sg_acc_transfer_rain();            /* the .ino calls this at hour boundary */
    HourSlot final;
    sg_acc_finish(&final);
    check(fabsf(final.rain_mm - 25.0f * RAIN_MM_PER_TIP_AS_FLOAT) < 0.0005f,
          "transfer-at-finish folds the final sub-minute tips into the hour (25)");
    check(sg_rain_tips() == 29,        /* 4 pre-hour + 25 in-hour */
          "ISR counter kept the full boot count (reset only at sg_acc_reset)");

    /* 4. pre-hour tips are excluded by sg_acc_reset ---------------------- */
    sg_acc_reset();
    sg_acc_finish(&final);
    check(fabsf(final.rain_mm - 0.0f) < 0.0005f,
          "sg_acc_reset excludes pre-hour tips (fresh hour starts at 0 mm)");

    printf(g_fails == 0 ? "\nRAIN PULSE TESTS: PASSED\n"
                        : "\nRAIN PULSE TESTS: FAILED (%d)\n", g_fails);
    return g_fails ? 1 : 0;
}