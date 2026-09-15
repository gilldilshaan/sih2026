#include "flood_model.h"
#include "flood_model_data.h"

#include <math.h>

static float tree_predict(const FloodNode *nodes, const float x[FLD_N_FEATURES])
{
    int node = 0;
    for (;;) {
        if (nodes[node].left < 0) {          /* leaf */
            return nodes[node].val;
        }
        if (x[nodes[node].feat] <= nodes[node].thr) {
            node = nodes[node].left;
        } else {
            node = nodes[node].right;
        }
    }
}

float flood_model_raw(const float x[FLD_N_FEATURES])
{
    float raw = FLD_INIT_RAW;
    int t;
    for (t = 0; t < FLD_N_TREES; t++) {
        raw += FLD_LEARNING_RATE * tree_predict(FLD_TREES[t], x);
    }
    return raw;
}

float flood_model_predict_proba(const float x[FLD_N_FEATURES])
{
    return 1.0f / (1.0f + expf(-flood_model_raw(x)));
}

int flood_model_risk_level(float proba)
{
    if (proba >= FLD_RISK_CRIT_MIN) {
        return 3;
    }
    if (proba >= FLD_RISK_HIGH_MIN) {
        return 2;
    }
    if (proba >= FLD_RISK_MED_MIN) {
        return 1;
    }
    return 0;
}

int flood_model_event(float proba)
{
    return proba >= FLD_THRESHOLD;
}