# FEATURE REGISTRY & ENHANCED MODEL REPORT

*2026-08-29 · Baseline vs enhanced comparison for BOTH models on the identical,
untouched 2025 chronological hold-out. Production artifacts unchanged; enhanced
models are versioned separately. Verdicts at the bottom.*

---

## 1. New data sources (provenance)

| Source | What | Coverage | Resolution | Access | Missingness |
|---|---|---|---|---|---|
| **NASA POWER** (daily, community AG) | T2M, T2M_MAX, T2M_MIN, RH2M, WS2M, PRECTOTCORR, GWETROOT (root-zone wetness) | 2021-01-01 → 2025-12-31, bbox 21.0–25.4 N / 83.3–88.0 E | ~0.5°×0.625° grid (63 points over the pilot bbox) | `ml/src/environment/power.py` — free API, no key, 1-param/≤366-day chunked requests (35 calls) | 1,826 NaN (one southern grid point, GWETROOT only) → median-imputed |
| **AWS Terrain Tiles** (terrarium z9) | elevation, slope | global; sampled over pilot bbox + station coords | ~300 m/px | `ml/src/environment/terrain.py` — keyless, same tiles the map uses | none |
| ESA WorldCover (land cover) | — | — | — | **EXCLUDED**: endpoint unreachable from this environment (DNS). Not approximated. | — |
| MODIS NDVI | — | — | — | **EXCLUDED**: requires Earthdata auth. Future work. | — |
| Roads/population (ignition proxies) | — | — | — | **EXCLUDED**: no reliable dataset in repo. Future work. | — |

Stored under `ml/data/environment/` (raw inputs kept out of the code ZIP;
regenerable via the two scripts above).

## 2. Feature registry

### Flood v3 additions (on top of the 34 production features)

| feature | source | update freq | spatial res | temporal res | causal availability | missing strategy |
|---|---|---|---|---|---|---|
| stage_lag_12h | CWC WL telemetry | hourly | station | hourly | value at t−12 h | median (preprocessor) |
| stage_delta_12h / stage_delta_24h | derived | hourly | station | hourly | stage(t) − stage(t−12/24 h) | median |
| rain_sum_72h / rain_sum_168h | CWC rain gauges | hourly | gauge | hourly, trailing 72/168 h | sums end at t | median |
| stage_roll_mean_12h | CWC WL | hourly | station | trailing 12 h | window ends at t | median |
| stage_slope_3h | derived | hourly | station | hourly | Δ3h(t) − Δ3h(t−3 h) (acceleration proxy) | median |
| gwetroot_lag1 / gwetroot_7d | NASA POWER GWETROOT | daily | ~0.5° grid, nearest point | daily, **lag-1 day** / 7 d mean of lag-1 | value of D−1 only | median |
| elevation_mean_m, slope_deg | AWS Terrain z9 | static | ~300 m sampled per station | static | always available | median |
| upstream_stage_lag_{3,6,12}h | CWC WL of upstream station | hourly | documented pairs only (Jamshedpur ← Adityapur/Chandil Dam; Ghatsila ← Jamshedpur) | hourly, positive lag | upstream stage at t−lag | median |

Causality verified by test: all lag/rolling constructions shift strictly
backwards; POWER is joined on D−1; labels are unchanged from production.

### Fire v2 additions (on top of the 9 baseline features)

| feature | source | update freq | spatial res | temporal res | causal availability | missing strategy |
|---|---|---|---|---|---|---|
| power_t2m_lag1, power_t2m_max_lag1, power_rh2m_lag1, power_ws2m_lag1 | NASA POWER | daily | nearest grid point to cell centre | daily, **lag-1 day** | value of D−1 only | HistGB native NaN |
| power_rh2m_7d | NASA POWER | daily | nearest grid point | 7 d mean of lag-1 values | ends at D−1 | HistGB native NaN |
| gwetroot_lag1 | NASA POWER | daily | nearest grid point | daily, lag-1 | value of D−1 only | HistGB native NaN |
| elevation_mean_m, slope_deg | AWS Terrain z9 | static | 5×5 lattice per 0.1° cell | static | always available | HistGB native NaN |

## 3. Results — identical 2025 hold-out, identical methodology

### Flood — BASELINE (production v2) vs ENHANCED (v3)

| Metric | v2 baseline | v3 enhanced | Δ |
|---|---|---|---|
| PR-AUC | 0.6288 | **0.8701** | **+0.2413** |
| ROC-AUC | 0.8011 | **0.8848** | +0.0837 |
| Precision | 0.4963 | **0.5527** | +0.0564 |
| Recall | **0.9251** | 0.9192 | −0.0059 |
| F1 | 0.6460 | **0.6904** | +0.0444 |
| FP (false alarms) | 6,390 | **5,062** | −1,328 |
| FN (missed events) | **510** | 550 | +40 |
| Confusion (tp/fp/fn/tn) | 6296/6390/510/4114 | 6256/5062/550/5442 | — |

**What improved the prediction** (permutation importance, AP scoring, 20 k-row
test sample): the top new contributor is **`gwetroot_7d` (+0.019, rank 5)** and
**`gwetroot_lag1` (+0.011, rank 8)** — i.e., NASA POWER root-zone wetness (how
saturated the catchment already is) is the information that converts the
precision gain; the remaining top ranks are the existing stage rolling stats.
Rate-of-change / slope / upstream features added little measurable AP on top of
the already-rich v2 delta/rolling set (they remain for completeness).

### Fire — BASELINE (v1) vs ENHANCED (v2)

| Metric | v1 baseline | v2 enhanced | Δ |
|---|---|---|---|
| PR-AUC | 0.2812 | **0.3677** | **+0.0865 (+31 %)** |
| ROC-AUC | 0.8997 | **0.9198** | +0.0201 |
| Precision @ τ | 0.2555 | **0.3341** | +0.0786 |
| Recall @ τ | 0.5234 | **0.5365** | +0.0131 |
| F1 @ τ | 0.3434 | **0.4118** | +0.0684 |
| Confusion (tp/fp/fn/tn) | 12290/35804/11190/541141 | 12596/25101/10884/551844 | FP −10,703 |

**Ablation (validation PR-AUC):** base 0.170 → +weather **0.298** → +soil 0.299
→ +terrain **0.306**. Weather (lag-1 RH/temperature/wind) is the dominant new
signal; terrain (elevation/slope) adds measurable value; soil is marginal on
top of weather.

**What improved the prediction:** `lat` (+0.151), `elevation_mean_m` (+0.132),
`power_rh2m_lag1` (+0.105), `lon` (+0.100), `doy_cos/sin` — i.e. *where* (eastern
plateau vs western plains), *how high*, *how dry the air was yesterday*, and
*when in the season*. Feature importance is association, not causation.

## 4. Promotion decisions

- **Fire v2 → PROMOTED to serving.** Held-out improvement is large and
  reproducible; serving features are realistic (climatological POWER/terrain in
  the precomputed zone curves; real-time stays with the rule engine). Backend
  serves `fire-susceptibility-v2.0-enhanced` (v1 JSON kept as fallback).
- **Flood v3 → VALIDATED, NOT promoted yet.** Reason: three serving features
  (`upstream_stage_lag_*`) require multi-station telemetry state, but the
  current `/predict` contract carries a single station's window — at serving
  they would median-impute (availability rule #3 fails). Promotion path:
  extend the platform to hold cross-station context (batch scoring or a
  station-context cache), then swap `backend/artifacts/model.joblib` with
  `flood_enhanced/model.joblib` (same bundle format). The pure-telemetry v3
  features (lags/deltas/windows/slope) are already production-compatible; only
  upstream + POWER need serving infrastructure (a daily POWER fetch job).

## 5. Negative / neutral results (documented honestly)

- `stage_slope_3h`, `upstream_stage_lag_*`, `gwetroot` on top of weather (fire):
  no measurable additional hold-out lift beyond the groups above.
- Land cover / NDVI / ignition proxies: **excluded** (access), not evaluated.
- Soil wetness for fire: marginal (+0.002 val) once weather is present — rain
  history already proxies saturation for fire purposes (it matters much more
  for flood).

## 6. Reproduce

```bash
cd ml
.venv/Scripts/python -m src.environment.power     # NASA POWER download (~10 min)
.venv/Scripts/python -m src.environment.terrain   # elevation/slope (~1 min)
.venv/Scripts/python train_flood_enhanced.py      # v3 + comparison artifacts
.venv/Scripts/python train_fire_enhanced.py       # fire v2 + ablation
.venv/Scripts/python promote_fire_curves.py       # serving curves (fire v2)
```
