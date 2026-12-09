import numpy as np
import pytest

from sanket.metrics import classification_metrics


def test_hand_calculated_values() -> None:
    # Predictions are 0, 1, 0 and targets are 0, 1, 1, so 2 of 3 are right.
    # Class 0: precision 1/2, recall 1, F1 2/3. Class 1: precision 1, recall 1/2, F1 2/3.
    scores = np.array([[0.9, 0.1], [0.2, 0.8], [0.6, 0.4]])
    result = classification_metrics(scores, np.array([0, 1, 1]))

    assert result.top1 == pytest.approx(2 / 3)
    assert result.top5 == 1.0  # fewer than 5 classes: every class is in the top 5
    assert result.macro_f1 == pytest.approx(2 / 3)
    np.testing.assert_allclose(result.per_class_accuracy, [1.0, 0.5])


def test_top5_needs_the_true_class_among_the_five_best() -> None:
    # Ranking is class 0, 1, 2, 3, 4, 5. Class 4 is 5th (inside), class 5 is 6th (outside).
    scores = np.tile(np.arange(6, 0, -1, dtype=float), (2, 1))
    result = classification_metrics(scores, np.array([4, 5]))

    assert result.top1 == 0.0
    assert result.top5 == 0.5


def test_class_with_no_samples() -> None:
    # Class 2 has no samples but is predicted once. It is left out of macro-F1.
    # Class 0: F1 0 (missed). Class 1: F1 1. Macro-F1 is (0 + 1) / 2.
    scores = np.array([[0.0, 0.0, 1.0], [0.0, 1.0, 0.0]])
    result = classification_metrics(scores, np.array([0, 1]))

    assert result.top1 == 0.5
    assert result.macro_f1 == pytest.approx(0.5)
    np.testing.assert_allclose(result.per_class_accuracy, [0.0, 1.0, np.nan])


@pytest.mark.parametrize(
    ("scores", "targets", "match"),
    [
        (np.zeros((2, 3)), np.array([0]), "expected scores"),
        (np.zeros(3), np.array([0, 1, 2]), "expected scores"),
        (np.zeros((2, 3)), np.array([0, 3]), "targets must be between"),
        (np.zeros((2, 3)), np.array([0, -1]), "targets must be between"),
        (np.zeros((0, 3)), np.array([], dtype=int), "at least one sample"),
    ],
)
def test_invalid_input_raises(scores: np.ndarray, targets: np.ndarray, match: str) -> None:
    with pytest.raises(ValueError, match=match):
        classification_metrics(scores, targets)
