#ifndef FLOOD_FEATURES_H
#define FLOOD_FEATURES_H

#include <stdint.h>

#include "flood_model_params.h"

#ifdef __cplusplus
extern "C" {
#endif

#define FLD_MAX_HOURS 720 /* 30 days: needed by stage_range_pos_720h (min_periods 168) */
#define FLD_NONE_HR    -2147483647 /* sentinel epoch_hour for an empty slot */

typedef struct {
    int32_t epoch_hour; /* floor(hour) of the slot; FLD_NONE_HR = unused */
    float   stage;      /* stage (water level - gauge zero), metres; NAN = missing */
    float   rain;       /* hourly rain, mm; NAN = missing */
} FldReading;

/* Oldest-first hourly grid buffer. Newer readings append at the end;
   gap hours are inserted as NAN rows so rolling windows stay grid-aligned
   (identical to pandas resample('1h')). */
typedef struct {
    FldReading data[FLD_MAX_HOURS];
    uint16_t   n; /* valid slots, data[0] oldest .. data[n-1] newest */
} FldHistory;

void fld_history_reset(FldHistory *h);

/* Insert one hourly sample. Rows strictly follow the hourly clock; the same
   epoch_hour overwrites the current slot (matches resample('1h').mean()
   when the node is sampled once per hour). CAUTION: any gap between the
   previous slot and this one is backfilled with NAN rows, up to FLD_MAX_HOURS. */
void fld_history_push(FldHistory *h, int32_t epoch_hour, float stage, float rain);

/* Compute the 34 features for the last grid row, then apply the EXACT
   training-time median imputation. The five temporal features derive from
   the last grid slot's own clock hour (mirroring backend/app/features.py,
   where the resampled row's hour column wins over "now"). A node that
   always pushes a current-hour slot gets the same result as now-based. */
int fld_compute_features(const FldHistory *h, float out[FLD_N_FEATURES]);

#ifdef __cplusplus
}
#endif

#endif /* FLOOD_FEATURES_H */