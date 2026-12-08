"""Classification metrics for the sign recognition model."""

from dataclasses import dataclass

import numpy as np

TOP_K = 5


@dataclass(frozen=True)
class Metrics:
    """Result of :func:`classification_metrics`.

    Attributes
    ----------
    top1 : float
        Share of samples whose highest-scoring class is the true class.
    top5 : float
        Share of samples whose true class is among the five highest scores.
        With fewer than five classes, all classes are used.
    macro_f1 : float
        Mean F1 over the classes that have at least one sample.
    per_class_accuracy : numpy.ndarray
        ``float64`` array of shape ``(num_classes,)``. It is ``nan`` for a class
        with no samples.
    """

    top1: float
    top5: float
    macro_f1: float
    per_class_accuracy: np.ndarray


def classification_metrics(scores: np.ndarray, targets: np.ndarray) -> Metrics:
    """Compute top-1, top-5, macro-F1 and per-class accuracy.

    Parameters
    ----------
    scores : numpy.ndarray
        Array of shape ``(n, num_classes)`` with one score per class and sample.
    targets : numpy.ndarray
        Integer array of shape ``(n,)`` with the true class of each sample, each
        between 0 and ``num_classes - 1``.

    Returns
    -------
    Metrics
        The four metrics.

    Raises
    ------
    ValueError
        If the shapes do not match, there are no samples, or a target is out of range.
    """
    scores = np.asarray(scores)
    targets = np.asarray(targets)
    if scores.ndim != 2 or targets.ndim != 1 or len(scores) != len(targets):
        raise ValueError(
            f"expected scores (n, classes) and targets (n,), got {scores.shape} and {targets.shape}"
        )
    num_samples, num_classes = scores.shape
    if num_samples == 0 or num_classes == 0:
        raise ValueError("scores must have at least one sample and one class")
    if not np.issubdtype(targets.dtype, np.integer):
        raise ValueError(f"targets must be integers, got {targets.dtype}")
    if targets.min() < 0 or targets.max() >= num_classes:
        raise ValueError(f"targets must be between 0 and {num_classes - 1}")

    ranking = np.argsort(-scores, axis=1, kind="stable")
    predictions = ranking[:, 0]
    correct = predictions == targets
    top_k = ranking[:, : min(TOP_K, num_classes)]

    support = np.bincount(targets, minlength=num_classes)
    predicted = np.bincount(predictions, minlength=num_classes)
    true_positive = np.bincount(targets[correct], minlength=num_classes)

    accuracy = np.divide(
        true_positive, support, out=np.full(num_classes, np.nan), where=support > 0
    )
    present = support > 0
    f1 = 2 * true_positive[present] / (support[present] + predicted[present])

    return Metrics(
        top1=float(correct.mean()),
        top5=float((top_k == targets[:, None]).any(axis=1).mean()),
        macro_f1=float(f1.mean()),
        per_class_accuracy=accuracy,
    )
