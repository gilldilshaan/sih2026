# Model Comparison (validation period, v2 pipeline)

_Generated 2026-08-28 22:51 UTC. Threshold = F2 optimum on validation. Test year untouched._

| Model | Accuracy | Precision | Recall | F1 | ROC-AUC | PR-AUC | FN | Train time (s) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| gradient_boosting | 0.810 | 0.649 | 0.516 | 0.575 | 0.829 | 0.700 | 4526 | 19.6 |
| lightgbm (tuned) | 0.828 | 0.865 | 0.368 | 0.516 | 0.835 | 0.695 | 5917 | 115.1 |
| xgboost | 0.827 | 0.832 | 0.382 | 0.524 | 0.824 | 0.688 | 5778 | 1.0 |
| random_forest (tuned) | 0.826 | 0.922 | 0.331 | 0.487 | 0.812 | 0.672 | 6256 | 91.0 |
| hist_gradient_boosting | 0.819 | 0.778 | 0.383 | 0.513 | 0.816 | 0.671 | 5777 | 7.0 |
| extra_trees | 0.802 | 0.738 | 0.322 | 0.448 | 0.774 | 0.620 | 6346 | 1.0 |
| logistic_regression | 0.622 | 0.292 | 0.361 | 0.323 | 0.537 | 0.286 | 5981 | 0.2 |

**Selected: `gradient_boosting` @ threshold 0.047** — highest validation PR-AUC.

## Threshold scan (validation, selected model)

|   threshold |   precision |   recall |    f1 |    f2 |   false_alarms |   missed_events |
|------------:|------------:|---------:|------:|------:|---------------:|----------------:|
|       0.047 |       0.359 |    0.936 | 0.519 | 0.708 |          15625 |             601 |
|       0.2   |       0.473 |    0.711 | 0.568 | 0.646 |           7422 |            2704 |
|       0.3   |       0.535 |    0.648 | 0.586 | 0.622 |           5267 |            3292 |
|       0.4   |       0.577 |    0.595 | 0.586 | 0.592 |           4074 |            3788 |
|       0.5   |       0.649 |    0.516 | 0.575 | 0.538 |           2609 |            4526 |
|       0.6   |       0.741 |    0.444 | 0.555 | 0.483 |           1456 |            5201 |
|       0.7   |       0.824 |    0.4   | 0.538 | 0.446 |            799 |            5617 |

Feature importances: permutation importance (validation subsample). Figure: reports/figures/feature_importance_gradient_boosting.png

## Before vs after (v1 feature set → v2 feature set + tuning)

| Metric | v1 (before) | v2 (after) |
| --- | --- | --- |
| model | random_forest | gradient_boosting |
| val PR-AUC | 0.666 | 0.700 |
| val recall | 0.990 | 0.516 |
| val precision | 0.309 | 0.649 |
| val F1 | 0.471 | 0.575 |
| feature count (post-preprocess) | — | 34 |
