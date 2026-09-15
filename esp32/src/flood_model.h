#ifndef FLOOD_MODEL_H
#define FLOOD_MODEL_H

#include "flood_model_params.h"

#ifdef __cplusplus
extern "C" {
#endif

/* Raw log-odds decision value = INIT_RAW + lr * sum of leaf values. */
float flood_model_raw(const float x[FLD_N_FEATURES]);

/* P(stage(t+6h) >= station P98 threshold). For the EXACT sklearn semantics:
   proba = 1 / (1 + exp(-raw)). */
float flood_model_predict_proba(const float x[FLD_N_FEATURES]);

/* Maps proba -> project decision, mirroring backend/app/predictor.py score().
   Returns 0 LOW, 1 MEDIUM, 2 HIGH, 3 CRITICAL. */
int flood_model_risk_level(float proba);

/* True when a HIGH_WATER_EVENT tail is declared (proba >= FLD_THRESHOLD). */
int flood_model_event(float proba);

#ifdef __cplusplus
}
#endif

#endif /* FLOOD_MODEL_H */