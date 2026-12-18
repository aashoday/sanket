"""Compare the signs the model gives on browser landmarks and on Python landmarks.

Issue #160. The model was trained on landmarks from Python MediaPipe. The browser runs
MediaPipe in JavaScript, which can find slightly different points. This module scores
both versions of the same videos and reports how often they agree.

The model is passed in as a function from a normalised sample to its scores, so this
module needs neither PyTorch nor ONNX Runtime.
"""

import json
from collections.abc import Callable, Sequence
from dataclasses import asdict, dataclass
from pathlib import Path

import numpy as np

from sanket.landmarks import LEFT_HAND, NUM_COORDS, NUM_LANDMARKS, RIGHT_HAND, LandmarkSample
from sanket.normalization import normalize

# Go if browser top-1 is at most this far below Python top-1 (rule of #160).
MAX_ACCURACY_DROP = 0.10

Scorer = Callable[[LandmarkSample], np.ndarray]


def load_browser_sample(path: Path, label: str) -> LandmarkSample:
    """Read one JSON file saved by the browser spike page (``/spike/landmarks``).

    The file holds ``landmarks`` (frames x 75 x 3) and ``mask`` (frames x 75), the
    same layout as the Python ``.npz`` files. Its ``label`` is not used: the label
    comes from the manifest.
    """
    data = json.loads(path.read_text(encoding="utf-8"))
    landmarks = np.asarray(data["landmarks"], dtype=np.float32)
    mask = np.asarray(data["mask"], dtype=bool)
    shape = (NUM_LANDMARKS, NUM_COORDS)
    if landmarks.ndim != 3 or landmarks.shape[1:] != shape or len(landmarks) == 0:
        raise ValueError(f"{path.name}: landmarks must be frames x 75 x 3, got {landmarks.shape}")
    if mask.shape != landmarks.shape[:2]:
        raise ValueError(f"{path.name}: mask must be {landmarks.shape[:2]}, got {mask.shape}")
    return LandmarkSample(landmarks, mask, label)


def hand_rates(sample: LandmarkSample) -> tuple[float, float]:
    """Share of frames in which the left and the right hand were found."""
    left = sample.mask[:, LEFT_HAND].any(axis=1).mean()
    right = sample.mask[:, RIGHT_HAND].any(axis=1).mean()
    return float(left), float(right)


def softmax(scores: np.ndarray) -> np.ndarray:
    """Probabilities from scores (logits)."""
    shifted = np.exp(scores - scores.max())
    return np.asarray(shifted / shifted.sum())


@dataclass(frozen=True)
class Landmarks:
    """The result for one video on one set of landmarks."""

    frames: int
    left_hand: float
    right_hand: float
    top1: str | None
    """The predicted sign, or None if the landmarks could not be normalised."""
    true_probability: float
    """The model's probability for the right sign (0 if not usable)."""


@dataclass(frozen=True)
class VideoResult:
    """Python and browser results for one video."""

    path: str
    label: str
    python: Landmarks
    browser: Landmarks

    @property
    def agree(self) -> bool:
        """Both landmarks were usable and give the same sign."""
        return self.python.top1 is not None and self.browser.top1 == self.python.top1

    @property
    def drop(self) -> float:
        """How much lower the browser's probability for the right sign is (negative: higher)."""
        return self.python.true_probability - self.browser.true_probability


def score_landmarks(
    sample: LandmarkSample, classes: Sequence[str], score: Scorer, label: str
) -> Landmarks:
    """Normalise and score one sample. A sample that cannot be normalised gets no sign."""
    left, right = hand_rates(sample)
    try:
        normalised = normalize(sample)
    except ValueError:
        return Landmarks(len(sample.landmarks), left, right, None, 0.0)
    scores = np.asarray(score(normalised), dtype=np.float64)
    if scores.shape != (len(classes),):
        raise ValueError(f"the model must give {len(classes)} scores, got {scores.shape}")
    probabilities = softmax(scores)
    top1 = classes[int(scores.argmax())]
    return Landmarks(
        len(sample.landmarks), left, right, top1, float(probabilities[classes.index(label)])
    )


def compare_video(
    path: str,
    label: str,
    python: LandmarkSample,
    browser: LandmarkSample,
    classes: Sequence[str],
    score: Scorer,
) -> VideoResult:
    """Score the Python and the browser landmarks of one video."""
    return VideoResult(
        path,
        label,
        score_landmarks(python, classes, score, label),
        score_landmarks(browser, classes, score, label),
    )


def summarize(results: Sequence[VideoResult]) -> dict[str, object]:
    """Agreement, accuracy of each, hand detection rates and the go or no-go."""
    if not results:
        raise ValueError("results must not be empty")
    count = len(results)

    def mean(values: list[float]) -> float:
        return float(np.mean(values))

    python_accuracy = mean([r.python.top1 == r.label for r in results])
    browser_accuracy = mean([r.browser.top1 == r.label for r in results])
    go = python_accuracy - browser_accuracy <= MAX_ACCURACY_DROP + 1e-12
    return {
        "videos": count,
        "top1_agreement": mean([r.agree for r in results]),
        "python_top1": python_accuracy,
        "browser_top1": browser_accuracy,
        "python_unusable": sum(r.python.top1 is None for r in results),
        "browser_unusable": sum(r.browser.top1 is None for r in results),
        "python_left_hand": mean([r.python.left_hand for r in results]),
        "python_right_hand": mean([r.python.right_hand for r in results]),
        "browser_left_hand": mean([r.browser.left_hand for r in results]),
        "browser_right_hand": mean([r.browser.right_hand for r in results]),
        "python_frames": mean([r.python.frames for r in results]),
        "browser_frames": mean([r.browser.frames for r in results]),
        "rule": f"go if browser top-1 is at most {MAX_ACCURACY_DROP:.0%} below Python top-1",
        "decision": "go" if go else "no-go",
    }


def biggest_differences(results: Sequence[VideoResult], count: int) -> list[VideoResult]:
    """The videos where the browser changes the right sign's probability the most."""
    return sorted(results, key=lambda r: abs(r.drop), reverse=True)[:count]


def as_dict(result: VideoResult) -> dict[str, object]:
    """One video as a JSON-ready dictionary."""
    return {**asdict(result), "agree": result.agree, "drop": result.drop}
