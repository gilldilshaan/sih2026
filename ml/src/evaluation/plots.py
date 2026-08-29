"""Figure generation (matplotlib, non-interactive Agg backend)."""

from __future__ import annotations

from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

from src.utils.config import figures_dir


def _save(fig: plt.Figure, name: str) -> Path:
    out = figures_dir() / name
    fig.tight_layout()
    fig.savefig(out, dpi=140)
    plt.close(fig)
    return out


def class_distribution(y: np.ndarray, title: str = "Class distribution") -> Path:
    fig, ax = plt.subplots(figsize=(4.5, 3.2))
    counts = np.bincount(y.astype(int), minlength=2)
    ax.bar(["no event (0)", f"event (1)\nn={counts[1]:,}"], counts, color=["#4b5563", "#fb923c"])
    ax.set_title(title)
    ax.set_ylabel("rows")
    for i, v in enumerate(counts):
        ax.text(i, v, f"{v:,}", ha="center", va="bottom", fontsize=9)
    return _save(fig, "class_distribution.png")


def confusion_matrix_fig(y_true: np.ndarray, proba: np.ndarray, threshold: float) -> Path:
    pred = (proba >= threshold).astype(int)
    tn = int(((pred == 0) & (y_true == 0)).sum())
    fp = int(((pred == 1) & (y_true == 0)).sum())
    fn = int(((pred == 0) & (y_true == 1)).sum())
    tp = int(((pred == 1) & (y_true == 1)).sum())
    fig, ax = plt.subplots(figsize=(4, 3.4))
    matrix = np.array([[tn, fp], [fn, tp]])
    ax.imshow(matrix, cmap="Oranges")
    for (i, j), v in np.ndenumerate(matrix):
        ax.text(j, i, f"{v:,}", ha="center", va="center", fontsize=11)
    ax.set_xticks([0, 1], ["pred 0", "pred 1"])
    ax.set_yticks([0, 1], ["true 0", "true 1"])
    ax.set_title(f"Confusion matrix (thr={threshold:.2f})")
    return _save(fig, "confusion_matrix.png")


def pr_fig(y_true: np.ndarray, proba: np.ndarray) -> Path:
    from sklearn.metrics import precision_recall_curve, average_precision_score

    p, r, _ = precision_recall_curve(y_true, proba)
    ap = average_precision_score(y_true, proba)
    fig, ax = plt.subplots(figsize=(4.5, 3.4))
    ax.plot(r, p, color="#f5a524")
    ax.set_xlabel("recall")
    ax.set_ylabel("precision")
    ax.set_title(f"PR curve (AP={ap:.3f})")
    return _save(fig, "pr_curve.png")


def roc_fig(y_true: np.ndarray, proba: np.ndarray) -> Path:
    from sklearn.metrics import roc_curve, roc_auc_score

    fpr, tpr, _ = roc_curve(y_true, proba)
    auc = roc_auc_score(y_true, proba)
    fig, ax = plt.subplots(figsize=(4.5, 3.4))
    ax.plot(fpr, tpr, color="#f5a524", label=f"AUC={auc:.3f}")
    ax.plot([0, 1], [0, 1], "--", color="#4b5563", lw=0.8)
    ax.set_xlabel("FPR")
    ax.set_ylabel("TPR")
    ax.set_title("ROC curve")
    ax.legend()
    return _save(fig, "roc_curve.png")


def importance_fig(importances: dict[str, float], model_name: str) -> Path:
    items = sorted(importances.items(), key=lambda kv: kv[1])[-12:]
    fig, ax = plt.subplots(figsize=(6, 4.2))
    ax.barh([k for k, _ in items], [v for _, v in items], color="#f5a524")
    ax.set_title(f"Feature importance — {model_name}")
    return _save(fig, f"feature_importance_{model_name}.png")


def calibration_fig(y_true: np.ndarray, proba: np.ndarray, bins: int = 10) -> Path:
    """Reliability diagram: predicted probability vs observed event rate."""
    edges = np.linspace(0, 1, bins + 1)
    preds, obs = [], []
    for i in range(bins):
        mask = (proba >= edges[i]) & (proba < edges[i + 1] if i < bins - 1 else proba <= edges[i + 1])
        if mask.sum() >= 20:
            preds.append(proba[mask].mean())
            obs.append(y_true[mask].mean())
    fig, ax = plt.subplots(figsize=(4.2, 3.6))
    ax.plot([0, 1], [0, 1], "--", color="#4b5563", lw=0.8)
    ax.plot(preds, obs, "o-", color="#f5a524")
    ax.set_xlabel("predicted P(event)")
    ax.set_ylabel("observed frequency")
    ax.set_title("Calibration (reliability)")
    return _save(fig, "calibration_curve.png")
