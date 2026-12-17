"""Measure how accuracy changes when a video has fewer frames per second.

The browser may find landmarks at 5 frames per second or less, while the training
videos have about 25. Here each raw video is cut to fewer frames, as the browser
would see it, then normalised and scored. Two ways of cutting are compared: keep
every k-th frame (an even rate), or keep the same number of frames chosen at random
(an uneven rate, like a busy phone).
"""

from collections.abc import Callable, Sequence
from dataclasses import dataclass

import numpy as np

from sanket.landmarks import LandmarkSample
from sanket.metrics import classification_metrics
from sanket.normalization import normalize

STEPS = (1, 2, 3, 5, 6)
SOURCE_FPS = 25.0

Scorer = Callable[[Sequence[LandmarkSample]], np.ndarray]


@dataclass(frozen=True)
class Setting:
    """One way of cutting a video: every ``step``-th frame, or as many random frames."""

    step: int
    random: bool

    @property
    def name(self) -> str:
        if self.step == 1:
            return "all frames"
        return f"{'random' if self.random else 'even'} 1/{self.step}"


@dataclass(frozen=True)
class Result:
    """Scores of one setting over all videos.

    ``unusable`` counts the videos that could not be normalised after the cut (no
    frame with both shoulders left). They count as wrong in ``top1`` and ``top5``.
    """

    setting: str
    step: int
    random: bool
    fps: float
    videos: int
    unusable: int
    mean_frames: float
    top1: float
    top5: float


def settings(steps: Sequence[int] = STEPS) -> list[Setting]:
    """Every ``step``-th frame for each step, and random frames for each step above 1."""
    if not steps or min(steps) < 1:
        raise ValueError(f"steps must be 1 or more, got {list(steps)}")
    result = [Setting(step, False) for step in steps]
    result += [Setting(step, True) for step in steps if step > 1]
    return result


def every_kth(sample: LandmarkSample, step: int) -> LandmarkSample:
    """Keep frames 0, ``step``, ``2 * step`` and so on."""
    return LandmarkSample(sample.landmarks[::step].copy(), sample.mask[::step].copy(), sample.label)


def random_frames(sample: LandmarkSample, count: int, rng: np.random.Generator) -> LandmarkSample:
    """Keep ``count`` frames chosen at random, in their original order."""
    frames = len(sample.landmarks)
    if not 1 <= count <= frames:
        raise ValueError(f"count must be between 1 and {frames}, got {count}")
    chosen = np.sort(rng.choice(frames, size=count, replace=False))
    return LandmarkSample(sample.landmarks[chosen], sample.mask[chosen], sample.label)


def cut(sample: LandmarkSample, setting: Setting, rng: np.random.Generator) -> LandmarkSample:
    """Cut a sample as ``setting`` says. Random cuts keep as many frames as even ones."""
    even = every_kth(sample, setting.step)
    if not setting.random:
        return even
    return random_frames(sample, len(even.landmarks), rng)


def run_study(
    samples: Sequence[LandmarkSample],
    classes: Sequence[str],
    score: Scorer,
    steps: Sequence[int] = STEPS,
    seed: int = 0,
    source_fps: float = SOURCE_FPS,
) -> list[Result]:
    """Cut, normalise and score raw samples for every setting.

    Parameters
    ----------
    samples : sequence of LandmarkSample
        Raw (not normalised) samples, for example the validation split.
    classes : sequence of str
        Class labels in model order.
    score : callable
        Takes normalised samples and returns scores of shape ``(n, num_classes)``.
    steps : sequence of int
        Frame steps to try. Step 1 is the full rate.
    seed : int
        Seed of the random cuts. Each step has its own generator, so a result does
        not depend on the other steps.
    source_fps : float
        Frame rate of the videos, used only to report an approximate rate.
    """
    if not samples:
        raise ValueError("samples must not be empty")
    index = {label: position for position, label in enumerate(classes)}
    results = []
    for setting in settings(steps):
        rng = np.random.default_rng([seed, setting.step])
        usable = []
        frames = []
        for sample in samples:
            short = cut(sample, setting, rng)
            frames.append(len(short.landmarks))
            try:
                usable.append(normalize(short))
            except ValueError:
                continue
        top1 = top5 = 0.0
        if usable:
            targets = np.array([index[sample.label] for sample in usable], dtype=np.int64)
            metrics = classification_metrics(score(usable), targets)
            share = len(usable) / len(samples)
            top1, top5 = metrics.top1 * share, metrics.top5 * share
        results.append(
            Result(
                setting=setting.name,
                step=setting.step,
                random=setting.random,
                fps=source_fps / setting.step,
                videos=len(samples),
                unusable=len(samples) - len(usable),
                mean_frames=float(np.mean(frames)),
                top1=top1,
                top5=top5,
            )
        )
    return results


def drop(results: Sequence[Result], step: int, random: bool) -> float:
    """Top-1 of the full rate minus top-1 of one setting, in points of accuracy (0 to 1)."""
    full = next(result for result in results if result.step == 1)
    chosen = next(r for r in results if r.step == step and r.random == random)
    return full.top1 - chosen.top1


def results_table(results: Sequence[Result]) -> str:
    """The results as a Markdown table."""
    lines = [
        "| Setting | About fps | Mean frames | Unusable | Top-1 | Top-5 |",
        "|---|---|---|---|---|---|",
    ]
    lines.extend(
        f"| {result.setting} | {result.fps:.1f} | {result.mean_frames:.1f} "
        f"| {result.unusable} | {result.top1:.3f} | {result.top5:.3f} |"
        for result in results
    )
    return "\n".join(lines)
