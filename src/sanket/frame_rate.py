"""Measure how accuracy changes when a video has fewer frames per second.

The browser may find landmarks at 5 frames per second or less, while the training
videos have about 25. Here each raw video is cut to fewer frames, as the browser
would see it, then normalised and scored. Two ways of cutting are compared: keep
every k-th frame (an even rate), or keep the same number of frames chosen at random
(an uneven rate, like a busy phone). The kept frames can then be filled back to the
full rate by linear interpolation, using the time of each kept frame.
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
    interpolated: bool = False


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


def random_indices(frames: int, count: int, rng: np.random.Generator) -> np.ndarray:
    """``count`` frame numbers out of ``frames``, chosen at random and sorted."""
    if not 1 <= count <= frames:
        raise ValueError(f"count must be between 1 and {frames}, got {count}")
    return np.sort(rng.choice(frames, size=count, replace=False))


def random_frames(sample: LandmarkSample, count: int, rng: np.random.Generator) -> LandmarkSample:
    """Keep ``count`` frames chosen at random, in their original order."""
    chosen = random_indices(len(sample.landmarks), count, rng)
    return LandmarkSample(sample.landmarks[chosen], sample.mask[chosen], sample.label)


def kept_frames(frames: int, setting: Setting, rng: np.random.Generator) -> np.ndarray:
    """Frame numbers that ``setting`` keeps. Random cuts keep as many frames as even ones."""
    even = np.arange(0, frames, setting.step)
    if not setting.random:
        return even
    return random_indices(frames, len(even), rng)


def cut(sample: LandmarkSample, setting: Setting, rng: np.random.Generator) -> LandmarkSample:
    """Cut a sample as ``setting`` says. Random cuts keep as many frames as even ones."""
    chosen = kept_frames(len(sample.landmarks), setting, rng)
    return LandmarkSample(sample.landmarks[chosen], sample.mask[chosen], sample.label)


def augment_frame_rate(
    sample: LandmarkSample, rng: np.random.Generator, max_step: int
) -> LandmarkSample:
    """Training augmentation: show a video at a random lower and uneven frame rate.

    A step k is picked at random from 1 to ``max_step``. With k = 1 the sample is
    returned as it is. Otherwise as many frames as every k-th frame would keep are
    chosen at random, in their original order.
    """
    if max_step < 1:
        raise ValueError(f"max_step must be 1 or more, got {max_step}")
    step = int(rng.integers(1, max_step + 1))
    if step == 1:
        return sample
    frames = len(sample.landmarks)
    chosen = random_indices(frames, -(-frames // step), rng)
    return LandmarkSample(sample.landmarks[chosen], sample.mask[chosen], sample.label)


def interpolate(sample: LandmarkSample, times: np.ndarray) -> LandmarkSample:
    """Fill the gaps between kept frames by linear interpolation.

    Parameters
    ----------
    sample : LandmarkSample
        The kept frames, in time order.
    times : numpy.ndarray
        Integer time of each kept frame, in source frames (for example 0, 5, 10),
        strictly increasing.

    Returns
    -------
    LandmarkSample
        One frame for each time from the first to the last kept time. A kept frame
        is copied as it is. In a filled frame, a point is found only if both kept
        frames around it have it; it is then on the straight line between them.
        Points that are not found are 0.
    """
    times = np.asarray(times)
    if len(times) != len(sample.landmarks):
        raise ValueError(f"expected {len(sample.landmarks)} times, got {len(times)}")
    if len(times) == 0 or np.any(np.diff(times) <= 0):
        raise ValueError("times must not be empty and must increase")
    if len(times) == 1:
        return LandmarkSample(sample.landmarks.copy(), sample.mask.copy(), sample.label)

    targets = np.arange(times[0], times[-1] + 1)
    left = np.clip(np.searchsorted(times, targets, side="right") - 1, 0, len(times) - 2)
    right = left + 1
    weight = (targets - times[left]) / (times[right] - times[left])
    on_left = weight == 0
    on_right = weight == 1

    before, after = sample.landmarks[left], sample.landmarks[right]
    w = weight[:, None, None].astype(np.float32)
    points = (1 - w) * before + w * after
    mask = sample.mask[left] & sample.mask[right]
    points[on_left], mask[on_left] = before[on_left], sample.mask[left][on_left]
    points[on_right], mask[on_right] = after[on_right], sample.mask[right][on_right]
    points[~mask] = 0
    return LandmarkSample(points.astype(np.float32), mask, sample.label)


def run_study(
    samples: Sequence[LandmarkSample],
    classes: Sequence[str],
    score: Scorer,
    steps: Sequence[int] = STEPS,
    seed: int = 0,
    source_fps: float = SOURCE_FPS,
    interpolated: bool = False,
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
    interpolated : bool
        Fill each cut video back to the full rate with :func:`interpolate` before
        it is normalised.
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
            kept = kept_frames(len(sample.landmarks), setting, rng)
            short = LandmarkSample(sample.landmarks[kept], sample.mask[kept], sample.label)
            if interpolated:
                short = interpolate(short, kept)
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
                interpolated=interpolated,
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
