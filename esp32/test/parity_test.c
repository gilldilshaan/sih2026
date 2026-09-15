/* Host validation harness — compares the transpiled C model + C feature
 * pipeline against Python/sklearn (used by ml/esp32_parity_test.py).
 *
 * Protocol (stdin/stdout):
 *   mode 1: "1 <nrows>\n" then nrows lines
 *           "<epoch_hour> <stage> <rain>\n"  (epoch_hour = floor(sec/3600))
 *           -> prints 34 "F <i> <value>" rows, then "P <proba> R <risk> E <event>"
 *   mode 2: "2 <n>\n" then n lines of 34 floats
 *           -> prints "P <proba> R <risk> E <event>" per vector
 */

#include "flood_model.h"
#include "flood_features.h"

#include <math.h>
#include <stdio.h>
#include <string.h>
#include <stdlib.h>
#include <time.h>

static float parse_f(const char *s)
{
    if (strcmp(s, "nan") == 0 || strcmp(s, "NAN") == 0) {
        return NAN;
    }
    return strtof(s, NULL);
}

int main(void)
{
    int mode;
    if (scanf("%d", &mode) != 1) {
        return 1;
    }

    if (mode == 1) {
        int nrows;
        FldHistory h;
        fld_history_reset(&h);
        if (scanf("%d", &nrows) != 1) return 1;
        for (int r = 0; r < nrows; r++) {
            long eh;
            char s1[64], s2[64];
            if (scanf("%ld %63s %63s", &eh, s1, s2) != 3) return 1;
            fld_history_push(&h, (int32_t)eh, parse_f(s1), parse_f(s2));
        }
        float x[FLD_N_FEATURES];
        if (fld_compute_features(&h, x) != 0) return 1;
        for (int i = 0; i < FLD_N_FEATURES; i++) {
            printf("F %d %.9g\n", i, x[i]);
        }
        printf("P %.9g R %d E %d\n",
               flood_model_predict_proba(x),
               flood_model_risk_level(flood_model_predict_proba(x)),
               flood_model_event(flood_model_predict_proba(x)));
    } else if (mode == 2) {
        int n;
        if (scanf("%d", &n) != 1) return 1;
        for (int r = 0; r < n; r++) {
            float x[FLD_N_FEATURES];
            for (int i = 0; i < FLD_N_FEATURES; i++) {
                if (scanf("%f", &x[i]) != 1) return 1;
            }
            float p = flood_model_predict_proba(x);
            printf("P %.9g R %d E %d\n", p, flood_model_risk_level(p), flood_model_event(p));
        }
    } else if (mode == 3) {
        /* micro-benchmark: n repeated single-vector inferences */
        long n;
        float x[FLD_N_FEATURES];
        if (scanf("%ld", &n) != 1) return 1;
        for (int i = 0; i < FLD_N_FEATURES; i++) {
            if (scanf("%f", &x[i]) != 1) return 1;
        }
        float p = 0.0f;
        clock_t t0 = clock();
        for (long r = 0; r < n; r++) {
            p = flood_model_predict_proba(x);
        }
        clock_t t1 = clock();
        double us = 1e6 * (double)(t1 - t0) / (double)CLOCKS_PER_SEC / (double)n;
        printf("AVG_US %.6f LAST %.9g\n", us, p);
    }
    return 0;
}