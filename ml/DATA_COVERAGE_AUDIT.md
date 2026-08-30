# DATA COVERAGE AUDIT — actual training data (raw bytes, not documentation)

*Audit date: 2026-08-29 · read-only inspection of `rwl_tel_hr_cwc_003_2021_2025.csv`,
`rainfall_tel_hr_cwc_{jh,od,wb}_2021_2025.csv` (via `ml/data/raw/tinyml/` →
`Downloads/Tinyml`) and `ml/artifacts/training_dataset.parquet`. No files were
modified; no data downloaded; nothing retrained.*

**Raw location note:** the configured raw files live at
`ml/data/raw/tinyml/`, which is a Windows junction to `C:\Users\gilld\Downloads\Tinyml\`
(61 files, ~1.7 GB). The repo itself contains **no raw CWC data** — only this
junction and the processed parquet. The 4 `.crdownload` files in that folder
are unfinished downloads.

---

## 1. Raw water-level data (basin file 003 — the model's label basis)

**421,469 rows · 22 stations · 2021-01-01 00:00 → 2025-12-31 14:00 (IST) ·
117 null level values · 0 duplicate timestamps**

### 1.1 Aggregate records per calendar month (all 22 stations summed)

| YEAR | JAN | FEB | MAR | APR | MAY | JUN | JUL | AUG | SEP | OCT | NOV | DEC | TOTAL RECORDS |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2021 | 8,036 | 8,145 | 10,373 | 11,923 | 11,516 | 9,905 | 4,987 | 2,836 | 484 | **0** | **1** | **0** | 68,206 |
| 2022 | **5** | **3** | **4** | **1** | 2,728 | 3,991 | 10,446 | 10,967 | 8,600 | 8,062 | 7,495 | 10,334 | 62,636 |
| 2023 | 9,273 | 9,664 | 9,917 | 9,072 | 7,750 | 7,337 | 3,359 | 6,127 | 6,810 | 7,413 | 9,678 | 9,638 | 96,038 |
| 2024 | 10,677 | 8,951 | 10,794 | 15,368 | 15,627 | 10,149 | 13,731 | 6,088 | 1,233 | 12,750 | 13,565 | 12,108 | 131,041 |
| 2025 | 11,763 | 6,217 | 7,480 | 7,475 | 6,382 | 5,127 | 5,007 | 3,569 | 3,538 | **0** | 1,809 | 5,181 | 63,548 |

### 1.2 Stations reporting per month

| YEAR | JAN | FEB | MAR | APR | MAY | JUN | JUL | AUG | SEP | OCT | NOV | DEC |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2021 | 17 | 18 | 18 | 18 | 18 | 17 | 18 | 18 | 10 | **0** | **1** | **0** |
| 2022 | **3** | **3** | **4** | **1** | 17 | 18 | 18 | 17 | 17 | 17 | 17 | 17 |
| 2023 | 16 | 16 | 17 | 17 | 16 | 17 | 18 | 18 | 18 | 18 | 18 | 18 |
| 2024 | 18 | 17 | 16 | 20 | 21 | 21 | 22 | 22 | 21 | 21 | 21 | 20 |
| 2025 | 18 | 20 | 20 | 20 | 20 | 20 | 21 | 20 | 20 | **0** | 19 | 20 |

### 1.3 Station-level coverage (raw WL)

| STATION | EARLIEST | LATEST | YEARS PRESENT | RECORD COUNT | MAX GAP | GAPS > 6 h | DUP TS |
|---|---|---|---|---|---|---|---|
| Adityapur | 2021-01-01 | 2025-12-30 | 5 | 31,202 | 3,815 h | 290 | 0 |
| Balimundali | 2021-01-01 | 2025-12-30 | 5 | 30,508 | 2,847 h | 342 | 0 |
| Bara Ghagara | 2021-01-01 | 2025-12-30 | 5 | 23,446 | 5,554 h | 396 | 0 |
| Baripada | 2021-01-05 | 2025-12-29 | 5 | 20,438 | 4,280 h | 311 | 0 |
| Basantpur | **2024-07-08** | 2025-12-30 | 2 | 6,841 | 1,121 h | 104 | 0 |
| Chandanpur | 2021-01-01 | 2025-12-29 | 5 | 19,654 | 4,280 h | 385 | 0 |
| Chandil Dam | 2021-01-01 | 2025-12-29 | 5 | 18,735 | 5,576 h | 377 | 0 |
| Fekoghat | 2021-01-01 | 2025-12-29 | 5 | 22,108 | 5,960 h | 321 | 0 |
| Galudih Barrage | **2024-04-04** | 2025-12-27 | 2 | 3,193 | 2,348 h | 114 | 0 |
| Getalsud Reservoir | **2024-04-04** | 2025-12-29 | 2 | 3,602 | 1,175 h | 160 | 0 |
| Ghatsila | 2024-04-04 | **2024-11-10** (dead) | 1 | 2,455 | 840 h | 33 | 0 |
| Jamshedpur | 2021-01-01 | 2025-12-29 | 5 | 20,304 | 5,960 h | 319 | 0 |
| Jamsholaghat | 2021-02-11 | 2025-12-31 | 5 | 16,135 | 4,592 h | 308 | 0 |
| Jeypore | 2021-01-01 | 2025-12-29 | 5 | 19,942 | 5,960 h | 345 | 0 |
| Kanke Rd. Bridge | 2021-01-01 | 2025-12-30 | 5 | 21,861 | 3,379 h | 229 | 0 |
| Karkari Road Bridge | 2021-01-01 | 2025-12-29 | 5 | 19,150 | 7,921 h | 250 | 0 |
| Mathani Road Bridge | 2021-01-01 | 2025-12-30 | 5 | 30,465 | 5,554 h | 299 | 0 |
| Muri | 2021-01-01 | 2025-12-29 | 5 | 21,064 | 5,960 h | 318 | 0 |
| Paradih | 2021-01-01 | 2025-12-30 | 5 | 26,485 | 6,363 h | 253 | 0 |
| Rajghat_1 | 2021-01-01 | 2025-12-29 | 5 | 20,019 | 5,960 h | 301 | 0 |
| Rd.Bridge D/S of Chandil Dam | 2021-01-01 | 2025-12-30 | 5 | 24,793 | 5,554 h | 404 | 0 |
| Saraikela Rd. Bridge | 2021-01-01 | **2025-07-21** (dead) | 5 | 19,069 | 7,796 h | 229 | 0 |

Missing calendar days (trained stations, worst years): Jamshedpur 2021 — **165/365 days
absent**; Karkari Rd. Bridge 2025 — **283/365**; Fekoghat 2025 — 215/365; Rajghat_1 2025 —
206/365; Adityapur 2021 — 150/365. Best year is 2023 (27–113 missing days).

## 2. What actually entered training (post-labeling truth)

The pipeline resamples each station to a **dense hourly grid** over its full
span (`resample("1h")`), so `training_dataset.parquet` has **831,545 rows** of
which **606,411 (72.9 %) are NaN padding** (e.g. 13,392 rows for Oct-2021 where
the raw file has **zero** rows — all-NaN). Values are **never interpolated**.

Labeling (`src/labeling/threshold.py → assign_labels`) **drops every NaN-target
row and every station without a train-period threshold**, so the model was
fitted/evaluated on **real rows only**:

**144,489 rows · 14,958 positives (10.35 %)** across the 7 threshold stations.

### 2.1 Real (post-label) rows per year × month — 7 trained stations

| YEAR | JAN | FEB | MAR | APR | MAY | JUN | JUL | AUG | SEP | OCT | NOV | DEC | TOTAL |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2021 | 3,344 | 3,429 | 3,766 | 4,526 | 4,835 | 4,320 | 2,045 | 1,203 | 208 | **0** | **1** | **1** | 27,678 |
| 2022 | **1** | **0** | **0** | **28** | 1,091 | 1,613 | 3,033 | 2,460 | 2,092 | 2,412 | 2,364 | 3,917 | 19,011 |
| 2023 | 3,941 | 4,415 | 4,354 | 4,010 | 3,311 | 3,212 | 2,101 | 3,261 | 3,563 | 3,088 | 3,746 | 3,982 | 42,984 |
| 2024 | 4,144 | 3,441 | 4,181 | 4,098 | 3,970 | 2,733 | 3,568 | 1,260 | 304 | 3,089 | 3,388 | 3,330 | 37,506 |
| 2025 | 3,697 | 2,096 | 2,003 | 2,026 | 1,857 | 1,293 | 1,182 | 789 | 745 | **0** | 422 | 1,200 | 17,310 |

### 2.2 Real hourly coverage % (7 trained stations; expected = stations × days × 24 h)

| YEAR | JAN | FEB | MAR | APR | MAY | JUN | JUL | AUG | SEP | OCT | NOV | DEC |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2021 | 64 % | 73 % | 72 % | 90 % | 93 % | 86 % | 39 % | 23 % | 7 % | **0 %** | **0 %** | **0 %** |
| 2022 | **0 %** | **0 %** | **0 %** | 1 % | 21 % | 37 % | 58 % | 47 % | 42 % | 46 % | 47 % | 75 % |
| 2023 | 76 % | 94 % | 84 % | 80 % | 74 % | 74 % | 40 % | 63 % | 71 % | 59 % | 74 % | 76 % |
| 2024 | 80 % | 71 % | 94 % | 95 % | 76 % | 54 % | 69 % | 24 % | **7 %** | 69 % | 78 % | 75 % |
| 2025 | 83 % | 52 % | 45 % | 56 % | 42 % | 30 % | 23 % | 15 % | 17 % | **0 %** | 12 % | 23 % |

### 2.3 Event prevalence by year — the distribution-shift red flag

| YEAR | real rows | positives | prevalence |
|---|---|---|---|
| 2021 | 27,678 | 493 | 1.78 % |
| 2022 | 19,011 | 1,669 | 8.78 % |
| 2023 | 42,984 | 221 | **0.51 %** |
| 2024 (val) | 37,411 | 5,747 | **15.4 %** |
| 2025 (test) | 17,310 | 6,806 | **39.3 %** |

A P98 threshold should be exceeded ≈ 2 % of the time in-distribution. 2024–2025
exceed it 15–39 % of the time. This is either a genuinely extreme two-year flood
period or a gauge/datum/quantile representativeness problem — **verify before
trusting any 2024-25 labels**. Splits: TRAIN 2021-23 = 89,652 rows @ 2.66 % ·
VAL 2024 = 37,411 @ 15.4 % · TEST 2025 = 17,310 @ 39.3 %.

## 3. Rainfall data (jh + od + wb state files, 129 gauges)

**494,676 rows · 2021-01-01 → 2025-12-29 · all 22 WL stations matched by name.**
Same hole pattern as WL, worse in early years: 2021 Oct–Dec ≈ 1,000 rows/month
(vs 16–28 k earlier in 2021); 2022 Jan–Apr ≈ 700–970 rows/month; **2025: Oct = 0,
Nov = 33, Dec = 350 rows**. 60.4 % of records are 0.0 mm (dry records — plausible
for tipping buckets, but early-2021 sparsity looks like event-only reporting).
Rainfall coverage is therefore **NOT equivalent** to WL coverage.

---

## 4. Direct answers

1. **Does 2021 contain only ~4 months?** No — 2021 contains **8 months**
   (Jan–Aug), a nearly-empty September (10 stations, 484 rows), and a fully
   missing Q4 (Oct 0, Nov 1, Dec 0 rows).
2. **Exact 2021 months present:** Jan, Feb, Mar, Apr, May, Jun, Jul, Aug
   (Sep fragmentary; Oct/Nov/Dec absent).
3. **Are those monsoon months?** The monsoon onset (Jun–Aug) is present but
   already degrading in-year (coverage Jul 39 %, Aug 23 %, Sep 7 %). What is
   missing is **late-monsoon withdrawal + post-monsoon (Sep–Dec)** — so 2021
   contributes almost no peak-withdrawal-season dynamics.
4. **Missing months in other years?** Yes: **2022 Jan–Apr** (0–1 % coverage);
   **2024 Sep** (7 %) and Aug (24 %); **2025 Oct (0 %), Nov (12 %), Dec (23 %)**,
   plus thinning Aug–Sep. Also station mortality: Ghatsila dead after 2024-11,
   Saraikela after 2025-07; Basantpur/Galudih/Getalsud only begin 2024.
5. **Does rainfall match WL coverage?** No — same calendar holes but even
   sparser (early-2021 and 2025 rainfall is near-absent; 60 % of all records
   are 0.0 mm).
6. **Interpolation/imputation before training?** Values: **never** — gaps stay
   NaN (verified: Oct-2021 padding rows are all-NaN). Rows: the parquet pads
   each station to a dense hourly grid (72.9 % NaN rows), but `assign_labels`
   drops all of them before fitting. The backend *serving* path imputes
   features from training medians for short windows — by design, unrelated.
7. **Did incomplete coverage enter the split?** The chronological split
   (train ≤ 2023-12-31, val 2024, test ≥ 2025-01-01) was applied to the padded
   frame, but after labeling the holes propagate as *absent rows*: training
   loses 2021 Q4 and 2022 Jan–Apr; validation loses most of Sep-2024; **the
   2025 test set has no October at all** and thins through H2. No month is
   entirely absent from training (Oct exists via 2022+2023), but monthly depth
   varies ~4×.

## 5. Impact on the CURRENT model

**A. Seasonal bias — YES, moderate.** All 12 months have some training rows,
but depth is uneven (Mar ≈ 12.5 k vs Oct ≈ 5.5 k; 2021's withdrawal season and
2022's pre-monsoon are missing). `month`/`season`/`is_monsoon` features learned
a skewed seasonal profile; late-monsoon withdrawal dynamics are
under-represented.

**B. Inflated Recall/F1/PR-AUC — partially, via prevalence, not padding.**
Metrics were computed on real rows only (labeling drops NaN), so there is no
fake-negative inflation. But test = 17,310 rows at **39.3 % prevalence** vs
training's 2.66 %, covering 11 of 12 months. Precision at the tuned τ = 0.047
is strongly prevalence-dependent: 0.496 measured at 39 % prevalence would be
much lower at realistic operational prevalence. The reported numbers are honest
for the covered subset but **overstate expected field performance**.

**C. 24 h median lead time — conditionally biased.** It is measured over 467/475
blocks *that have data*. Events inside outages are invisible (survivorship), and
the missing Oct-2025 removes exactly the withdrawal-season regime. Treat it as
"lead time during well-observed periods".

**D. Flood-event prevalence distortion — YES, the biggest statistical issue.**
0.51 % (2023) → 39 % (2025) across identical thresholds is not explained by
coverage alone. Suspect (i) genuinely extreme 2024–25, (ii) gauge datum changes
mid-series, or (iii) P98 thresholds fit on an unrepresentative 2021–23 window
(itself hole-ridden). This must be resolved before labels are trusted.

**E. Is the 2025 hold-out trustworthy?** As a *chronological, real-label* check
on 17,310 rows — yes, it is the most honest evaluation available. As a "full
2025" estimate — no (Oct missing, Aug/Sep at 15–17 %, H2 thinning, prevalence
shift). Report it as "2025 available-data subset".

**F. Exclude or complete?** Complete, don't exclude: re-download the missing
windows (2021 Sep–Dec, 2022 Jan–Apr, 2024 Aug–Sep, 2025 Oct–Dec — WL *and*
rainfall) from the CWC portal if still served; keep every real row from the
existing years. Exclusion would discard 2023, the only near-complete year.

## 6. Verdict

**DATA QUALITY FOR RETRAINING: PROBLEMATIC**

(not CRITICAL: labeling is honest — real rows only, chronological split held,
no interpolation, no fake negatives; but the holes, the 72.9 % padded canonical
frame, and the 2.7 %→39 % prevalence shift make a retrain on the *current* data
untrustworthy without the fixes below.)

### Priority 1 — Make the dataset honest at rest
Persist the post-label frame (or a `real_row`/`label` flag column) so no
consumer can repeat the NaN→0 label trap; report 144,489 rows / 10.35 % as the
dataset size everywhere (831,545 is grid slots, not data); document the dense
grid + drop behavior in DATA_AUDIT.md; copy the raw CWC CSVs into the repo (or
out of Downloads — the junction breaks on any other machine).

### Priority 2 — Complete the record & verify labels
Re-download the missing windows (2021 Sep–Dec, 2022 Jan–Apr, 2024 Aug–Sep,
2025 Oct–Dec, WL + rainfall); audit gauge datums/station metadata for 2024–25
to explain the prevalence explosion; investigate the unfinished `.crdownload`
files (possibly the very downloads that were lost).

### Priority 3 — Recalibrate, then retrain on completed data
Recompute station P98 thresholds on the fuller record; re-tune the operating
threshold on prevalence-realistic validation; re-report metrics with per-month
coverage transparency and per-year prevalence. (No model-architecture change is
needed — this is a data problem.)

---

*Detailed figures: sections 1–3 above. All numbers computed directly from the
raw CSVs and `training_dataset.parquet` on 2026-08-29.*
