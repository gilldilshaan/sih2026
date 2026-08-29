"""Evaluation metrics, threshold selection and figures.

Flood-warning priority: false negatives (missed events) are the costliest
error, so recall-oriented metrics lead every report.
"""

from __future__ import annotations

import time
from dataclasses import asdict, dataclass

import numpy as np
import pandas as pd
from sklearn.metrics import (
    average_precision_score,
    confusion_matrix,
    precision_recall_curve,
    roc_auc_score,
    roc_curve,
)


@dataclass
class Metrics:
    threshold: float
    accuracy: float
    precision: float
    recall: float
    f1: float
    roc_auc: float
    pr_auc: float
    fn: int
    fp: int
    tp: int
    tn: int
    fnr: float
    fpr: float
    latency_ms_per_1k: float

    def as_dict(self) -> dict:
        return asdict(self)

    def as_markdown_row(self, name: str) -> str:
        return (
            f"| {name} | {self.accuracy:.3f} | {self.precision:.3f} | {self.recall:.3f} | "
            f"{self.f1:.3f} | {self.roc_auc:.3f} | {self.pr_auc:.3f} | {self.fnr:.3f} | "
            f"{self.latency_ms_per_1k:.2f} |"
        )


def evaluate(y_true: np.ndarray, proba: np.ndarray, threshold: float) -> Metrics:
    pred = (proba >= threshold).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_true, pred, labels=[0, 1]).ravel()
    start = time.perf_counter()
    for _ in range(20):
        (proba >= threshold).astype(int)
    latency = (time.perf_counter() - start) / 20 * 1000 / max(len(y_true) / 1000, 1e-9)
    return Metrics(
        threshold=round(float(threshold), 3),
        accuracy=float((pred == y_true).mean()),
        precision=float(tp / (tp + fp)) if (tp + fp) else 0.0,
        recall=float(tp / (tp + fn)) if (tp + fn) else 0.0,
        f1=float(2 * tp / (2 * tp + fp + fn)) if (2 * tp + fp + fn) else 0.0,
        roc_auc=float(roc_auc_score(y_true, proba)) if len(np.unique(y_true)) > 1 else float("nan"),
        pr_auc=float(average_precision_score(y_true, proba)) if len(np.unique(y_true)) > 1 else float("nan"),
        fn=int(fn),
        fp=int(fp),
        tp=int(tp),
        tn=int(tn),
        fnr=float(fn / (fn + tp)) if (fn + tp) else 0.0,
        fpr=float(fp / (fp + tn)) if (fp + tn) else 0.0,
        latency_ms_per_1k=round(latency, 3),
    )


def select_threshold_recall_weighted(
    y_true: np.ndarray, proba: np.ndarray, beta: float = 2.0
) -> tuple[float, pd.DataFrame]:
    """Pick the operating threshold on VALIDATION data by maximising F-beta
    (beta=2 weights recall over precision — appropriate for warnings)."""
    precision, recall, thresholds = precision_recall_curve(y_true, proba)
    f_beta = (
        (1 + beta**2) * precision * recall / (beta**2 * precision + recall + 1e-12)
    )
    # precision_recall_curve returns thresholds for all but the last point.
    best_i = int(np.argmax(f_beta[:-1]))
    best_threshold = float(thresholds[best_i])

    rows = []
    for thr in sorted({0.2, 0.3, 0.4, 0.5, 0.6, 0.7, round(best_threshold, 3)}):
        pred = (proba >= thr).astype(int)
        tp = int(((pred == 1) & (y_true == 1)).sum())
        fp = int(((pred == 1) & (y_true == 0)).sum())
        fn = int(((pred == 0) & (y_true == 1)).sum())
        prec = tp / (tp + fp) if (tp + fp) else 0.0
        rec = tp / (tp + fn) if (tp + fn) else 0.0
        rows.append(
            {
                "threshold": thr,
                "precision": round(prec, 3),
                "recall": round(rec, 3),
                "f1": round(2 * prec * rec / (prec + rec + 1e-12), 3),
                "f2": round(
                    5 * prec * rec / (4 * prec + rec + 1e-12), 3
                ),
                "false_alarms": fp,
                "missed_events": fn,
            }
        )
    return best_threshold, pd.DataFrame(rows)


def pr_curve_points(y_true: np.ndarray, proba: np.ndarray):
    p, r, _ = precision_recall_curve(y_true, proba)
    return p, r


def roc_curve_points(y_true: np.ndarray, proba: np.ndarray):
    fpr, tpr, _ = roc_curve(y_true, proba)
    return fpr, tpr
