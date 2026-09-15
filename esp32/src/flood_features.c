#include "flood_features.h"
#include "flood_model_params.h"

#include <math.h>
#include <stdint.h>
#include <string.h>

/* ───────────────────────── civil time from epoch ─────────────────────────
   Implements the clock-to-temporal mapping of
   backend/app/features.py: hour, dayofweek(Mon=0), month, season=(m%12)//3,
   is_monsoon. All in UTC. Howard Hinnant's civil_from_days. */

static void fld_civil_from_epoch(int64_t epoch_sec, int *hour, int *dow,
                                 int *day, int *month, int *year)
{
    int64_t days = epoch_sec / 86400;
    int64_t rem = epoch_sec % 86400;
    if (rem < 0) {
        rem += 86400;
        days -= 1;
    }
    *hour = (int)(rem / 3600);
    *dow = (int)((days + 3) % 7); /* 1970-01-01 = Thursday = weekday() 3 */

    /* civil_from_days */
    {
        int64_t z = days + 719468;
        int64_t era = (z >= 0 ? z : z - 146096) / 146097;
        unsigned doe = (unsigned)(z - era * 146097);
        unsigned yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
        int64_t y = (int64_t)yoe + era * 400;
        unsigned doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
        unsigned mp = (5 * doy + 2) / 153;
        unsigned d = doy - (153 * mp + 2) / 5 + 1;
        unsigned m = mp < 10 ? mp + 3 : mp - 9;
        y += (m <= 2);
        *day = (int)d;
        *month = (int)m;
        *year = (int)y;
    }
}

/* ───────────────────────── rolling-window helpers ─────────────────────────
   Replicate pandas rolling(min_periods=N): NAN samples are skipped when
   counting toward min_periods and excluded from the aggregation. A window
   with fewer than min_periods valid samples yields NAN. std uses ddof=1. */

static int count_nan(const float *a, int s, int e)
{
    int c = 0, i;
    for (i = s; i <= e; i++) {
        if (isnan(a[i])) {
            c++;
        }
    }
    return c;
}

static float win_sum(const float *a, int s, int e, int minp)
{
    int valid = (e - s + 1) - count_nan(a, s, e);
    if (valid < minp) {
        return NAN;
    }
    float acc = 0.0f;
    int i;
    for (i = s; i <= e; i++) {
        if (!isnan(a[i])) {
            acc += a[i];
        }
    }
    return acc;
}

static float win_mean(const float *a, int s, int e, int minp)
{
    int valid = (e - s + 1) - count_nan(a, s, e);
    if (valid < minp) {
        return NAN;
    }
    float acc = 0.0f;
    int i;
    for (i = s; i <= e; i++) {
        if (!isnan(a[i])) {
            acc += a[i];
        }
    }
    return acc / (float)valid;
}

static float win_std(const float *a, int s, int e, int minp)
{
    float m = win_mean(a, s, e, minp);
    if (isnan(m)) {
        return NAN;
    }
    int valid = (e - s + 1) - count_nan(a, s, e);
    if (valid < 2) {
        return NAN;
    }
    float acc = 0.0f;
    int i;
    for (i = s; i <= e; i++) {
        if (!isnan(a[i])) {
            float d = a[i] - m;
            acc += d * d;
        }
    }
    return sqrtf(acc / (float)(valid - 1));
}

static float win_max(const float *a, int s, int e, int minp)
{
    int valid = (e - s + 1) - count_nan(a, s, e);
    if (valid < minp) {
        return NAN;
    }
    float m = -INFINITY;
    int i;
    for (i = s; i <= e; i++) {
        if (!isnan(a[i]) && a[i] > m) {
            m = a[i];
        }
    }
    return m;
}

static float win_min(const float *a, int s, int e, int minp)
{
    int valid = (e - s + 1) - count_nan(a, s, e);
    if (valid < minp) {
        return NAN;
    }
    float m = INFINITY;
    int i;
    for (i = s; i <= e; i++) {
        if (!isnan(a[i]) && a[i] < m) {
            m = a[i];
        }
    }
    return m;
}

static void win_bounds(int i0, int w, int *s, int *e)
{
    *s = i0 - w + 1;
    if (*s < 0) {
        *s = 0;
    }
    *e = i0;
}

void fld_history_reset(FldHistory *h)
{
    h->n = 0;
}

void fld_history_push(FldHistory *h, int32_t epoch_hour, float stage, float rain)
{
    if (h->n > 0 && h->data[h->n - 1].epoch_hour == epoch_hour) {
        /* same-hour overwrite (one reading per hour == resample mean) */
        h->data[h->n - 1].stage = stage;
        h->data[h->n - 1].rain = rain;
        return;
    }
    if (h->n == 0) {
        h->data[0].epoch_hour = epoch_hour;
        h->data[0].stage = stage;
        h->data[0].rain = rain;
        h->n = 1;
        return;
    }
    /* backfill gap hours as NAN rows to preserve grid alignment */
    int32_t last = h->data[h->n - 1].epoch_hour;
    while (last + 1 < epoch_hour) {
        if (h->n >= FLD_MAX_HOURS) {
            memmove(&h->data[0], &h->data[1], sizeof(FldReading) * (h->n - 1));
            h->n--;
        }
        FldReading *r = &h->data[h->n++];
        r->epoch_hour = last + 1;
        r->stage = NAN;
        r->rain = NAN;
        last++;
    }
    if (h->n >= FLD_MAX_HOURS) {
        memmove(&h->data[0], &h->data[1], sizeof(FldReading) * (h->n - 1));
        h->n--;
    }
    FldReading *r = &h->data[h->n++];
    r->epoch_hour = epoch_hour;
    r->stage = stage;
    r->rain = rain;
}

int fld_compute_features(const FldHistory *h, float out[FLD_N_FEATURES])
{
    if (h->n == 0) {
        return -1;
    }

    const int i0 = h->n - 1;
    /* stage / rain arrays are interleaved inside FldReading; extract views. */
    float s[FLD_MAX_HOURS];
    float r[FLD_MAX_HOURS];
    int i;
    for (i = 0; i < h->n; i++) {
        s[i] = h->data[i].stage;
        r[i] = h->data[i].rain;
    }

    float x[FLD_N_FEATURES];

    /* stage lags (shift: index i0-lag, missing -> NAN) */
    {
        float lag1 = (i0 - 1 >= 0) ? s[i0 - 1] : NAN;
        float lag3 = (i0 - 3 >= 0) ? s[i0 - 3] : NAN;
        float lag6 = (i0 - 6 >= 0) ? s[i0 - 6] : NAN;
        float lag24 = (i0 - 24 >= 0) ? s[i0 - 24] : NAN;
        x[0] = lag1;
        x[1] = lag3;
        x[2] = lag6;
        x[3] = lag24;
        x[4] = s[i0] - lag1;
        x[5] = s[i0] - lag3;
        x[6] = s[i0] - lag6;
    }

    /* rolling stage stats */
    {
        int s6, e6, s24, e24, s168, e168, s720, e720;
        win_bounds(i0, 6, &s6, &e6);
        win_bounds(i0, 24, &s24, &e24);
        win_bounds(i0, 168, &s168, &e168);
        win_bounds(i0, 720, &s720, &e720);

        x[7] = win_mean(s, s6, e6, 2);   /* stage_roll_mean_6h  */
        x[8] = win_std(s, s6, e6, 2);    /* stage_roll_std_6h   */
        x[9] = win_max(s, s6, e6, 2);    /* stage_roll_max_6h   */
        x[10] = win_mean(s, s24, e24, 8);/* stage_roll_mean_24h */
        x[11] = win_std(s, s24, e24, 8); /* stage_roll_std_24h  */
        x[12] = win_max(s, s24, e24, 8); /* stage_roll_max_24h  */
        x[13] = win_min(s, s6, e6, 2);   /* stage_roll_min_6h   */
        x[14] = win_min(s, s24, e24, 6); /* stage_roll_min_24h  */

        float mean168 = win_mean(s, s168, e168, 72); /* stage_roll_mean_168h */
        x[15] = mean168;
        x[16] = s[i0] - mean168; /* stage_baseline_dev_168h */

        float mn720 = win_min(s, s720, e720, 168);
        float mx720 = win_max(s, s720, e720, 168);
        if (isnan(mn720) || isnan(mx720)) {
            x[17] = NAN; /* stage_range_pos_720h */
        } else {
            x[17] = (s[i0] - mn720) / (mx720 - mn720 + 1e-9f);
        }
    }

    /* rainfall */
    {
        int s6, e6, s3, e3, s12, e12, s24, e24, s48, e48, s1, e1;
        win_bounds(i0, 1, &s1, &e1);
        win_bounds(i0, 3, &s3, &e3);
        win_bounds(i0, 6, &s6, &e6);
        win_bounds(i0, 12, &s12, &e12);
        win_bounds(i0, 24, &s24, &e24);
        win_bounds(i0, 48, &s48, &e48);

        x[18] = win_sum(r, s1, e1, 1);    /* rain_sum_1h  */
        x[19] = win_sum(r, s3, e3, 1);    /* rain_sum_3h  */
        x[20] = win_sum(r, s6, e6, 1);    /* rain_sum_6h  */
        x[21] = win_sum(r, s12, e12, 1);  /* rain_sum_12h */
        x[22] = win_sum(r, s24, e24, 1);  /* rain_sum_24h */
        x[23] = win_sum(r, s48, e48, 1);  /* rain_sum_48h */

        /* rain_nan_count_24h = count of NAN rain hours in last 24 */
        x[24] = (float)count_nan(r, s24, e24);

        x[25] = win_max(r, s6, e6, 1);    /* rain_max_6h */
        x[26] = win_max(r, s3, e3, 1);    /* rain_max_3h */

        float sum3 = x[19];
        x[27] = sum3 / 3.0f;              /* rain_mean_intensity_3h */

        /* rain_accel_3h = sum3(i0) - sum3(i0-3) */
        if (i0 - 3 >= 0) {
            int s2, e2;
            win_bounds(i0 - 3, 3, &s2, &e2);
            x[28] = x[19] - win_sum(r, s2, e2, 1);
        } else {
            x[28] = NAN;
        }
    }

    /* temporal (from the last grid slot's own clock hour, mirroring
       backend/app/features.py, where the resampled row's hour column wins
       over "now" — a node that pushes a current-hour slot sees the same) */
    {
        int hour, dow, day, month, year;
        fld_civil_from_epoch((int64_t)h->data[i0].epoch_hour * 3600LL,
                             &hour, &dow, &day, &month, &year);
        x[29] = (float)hour;                       /* hour      */
        x[30] = (float)dow;                        /* dayofweek (Mon=0) */
        x[31] = (float)month;                      /* month     */
        x[32] = (float)((month % 12) / 3);         /* season    */
        x[33] = (month >= 6 && month <= 9) ? 1.0f : 0.0f; /* is_monsoon */
    }

    /* exact training-time median imputation (preprocessor.joblib) */
    for (i = 0; i < FLD_N_FEATURES; i++) {
        out[i] = isnan(x[i]) ? FLD_FEATURE_MEDIANS[i] : x[i];
    }
    return 0;
}