from collections.abc import Sequence

import numpy as np
import pytest
from helpers import make_sample

from sanket.frame_rate import (
    Result,
    Setting,
    cut,
    drop,
    every_kth,
    random_frames,
    results_table,
    run_study,
    settings,
)
from sanket.landmarks import LEFT_SHOULDER, RIGHT_SHOULDER, LandmarkSample

CLASSES = ["sign_a", "sign_b", "sign_c"]


def _sample(rng: np.random.Generator, frames: int, label: str) -> LandmarkSample:
    """Raw-looking sample with both shoulders in every frame."""
    sample = make_sample(rng, frames=frames, label=label)
    sample.landmarks[:, LEFT_SHOULDER, :2] = (0.4, 0.5)
    sample.landmarks[:, RIGHT_SHOULDER, :2] = (0.6, 0.5)
    return sample


def _numbered(frames: int) -> LandmarkSample:
    """Sample whose frame number is stored in every x value, to follow the cuts."""
    landmarks = np.zeros((frames, 75, 3), dtype=np.float32)
    landmarks[..., 0] = np.arange(frames, dtype=np.float32)[:, None]
    return LandmarkSample(landmarks, np.ones((frames, 75), dtype=bool), "sign_a")


def _frame_numbers(sample: LandmarkSample) -> list[int]:
    return [int(value) for value in sample.landmarks[:, 0, 0]]


def test_settings_have_even_cuts_and_random_cuts_above_step_one() -> None:
    names = [setting.name for setting in settings((1, 2, 5))]

    assert names == ["all frames", "even 1/2", "even 1/5", "random 1/2", "random 1/5"]


@pytest.mark.parametrize("steps", [(), (0, 2)])
def test_settings_reject_bad_steps(steps: tuple[int, ...]) -> None:
    with pytest.raises(ValueError, match="steps"):
        settings(steps)


def test_every_kth_keeps_the_first_frame_and_then_every_step() -> None:
    assert _frame_numbers(every_kth(_numbered(11), 5)) == [0, 5, 10]


def test_random_frames_keep_order_and_count_without_repeats() -> None:
    result = random_frames(_numbered(20), 6, np.random.default_rng(1))

    numbers = _frame_numbers(result)
    assert len(numbers) == 6
    assert numbers == sorted(set(numbers))


@pytest.mark.parametrize("count", [0, 21])
def test_random_frames_reject_a_bad_count(count: int) -> None:
    with pytest.raises(ValueError, match="count"):
        random_frames(_numbered(20), count, np.random.default_rng(1))


def test_random_cut_keeps_as_many_frames_as_the_even_cut() -> None:
    sample = _numbered(23)
    rng = np.random.default_rng(0)

    even = cut(sample, Setting(5, False), rng)
    uneven = cut(sample, Setting(5, True), rng)

    assert len(uneven.landmarks) == len(even.landmarks) == 5


def _perfect_scorer(samples: Sequence[LandmarkSample]) -> np.ndarray:
    scores = np.zeros((len(samples), len(CLASSES)), dtype=np.float32)
    for row, sample in enumerate(samples):
        scores[row, CLASSES.index(sample.label)] = 1
    return scores


def test_study_scores_normalised_cuts(rng: np.random.Generator) -> None:
    samples = [_sample(rng, 30, label) for label in CLASSES]
    seen: list[LandmarkSample] = []

    def scorer(chosen: Sequence[LandmarkSample]) -> np.ndarray:
        seen.extend(chosen)
        return _perfect_scorer(chosen)

    results = run_study(samples, CLASSES, scorer, steps=(1, 3))

    assert [result.setting for result in results] == ["all frames", "even 1/3", "random 1/3"]
    assert [result.mean_frames for result in results] == [30, 10, 10]
    assert all(result.top1 == result.top5 == 1 for result in results)
    assert results[1].fps == pytest.approx(25 / 3)
    shoulders = seen[0].landmarks[0, [LEFT_SHOULDER, RIGHT_SHOULDER], 0]
    np.testing.assert_allclose(shoulders, [-0.5, 0.5], atol=1e-6)  # normalised


def test_unusable_videos_count_as_wrong(rng: np.random.Generator) -> None:
    good = _sample(rng, 10, "sign_a")
    # Shoulders only in odd frames: every 2nd frame (0, 2, ...) has none left.
    odd = _sample(rng, 10, "sign_b")
    odd.mask[::2, LEFT_SHOULDER] = False
    odd.landmarks[::2, LEFT_SHOULDER] = 0

    results = run_study([good, odd], CLASSES, _perfect_scorer, steps=(1, 2))

    full, even = results[0], results[1]
    assert (full.unusable, full.top1) == (0, 1.0)
    assert (even.unusable, even.top1, even.top5) == (1, 0.5, 0.5)


def test_no_usable_video_gives_zero(rng: np.random.Generator) -> None:
    sample = _sample(rng, 4, "sign_a")
    sample.mask[:, LEFT_SHOULDER] = False
    sample.landmarks[:, LEFT_SHOULDER] = 0

    (result,) = run_study([sample], CLASSES, _perfect_scorer, steps=(1,))

    assert (result.unusable, result.top1, result.top5) == (1, 0.0, 0.0)


def test_random_cuts_repeat_with_the_same_seed(rng: np.random.Generator) -> None:
    samples = [_sample(rng, 40, label) for label in CLASSES]

    def picked(seed: int) -> np.ndarray:
        seen: list[np.ndarray] = []

        def scorer(chosen: Sequence[LandmarkSample]) -> np.ndarray:
            seen.extend(sample.landmarks for sample in chosen)
            return _perfect_scorer(chosen)

        run_study(samples, CLASSES, scorer, steps=(5,), seed=seed)
        return np.concatenate(seen)

    np.testing.assert_array_equal(picked(3), picked(3))
    assert not np.array_equal(picked(3), picked(4))


def test_study_needs_samples() -> None:
    with pytest.raises(ValueError, match="samples"):
        run_study([], CLASSES, _perfect_scorer)


def _result(step: int, random: bool, top1: float) -> Result:
    return Result(f"s{step}", step, random, 25 / step, 10, 0, 50 / step, top1, 1.0)


def test_drop_is_full_rate_minus_the_setting() -> None:
    results = [_result(1, False, 0.9), _result(5, False, 0.86), _result(5, True, 0.8)]

    assert drop(results, 5, random=False) == pytest.approx(0.04)
    assert drop(results, 5, random=True) == pytest.approx(0.1)


def test_results_table_has_one_row_per_result() -> None:
    table = results_table([_result(1, False, 0.9), _result(5, True, 0.8)])

    lines = table.splitlines()
    assert len(lines) == 4
    assert lines[0].startswith("| Setting | About fps")
    assert lines[3] == "| s5 | 5.0 | 10.0 | 0 | 0.800 | 1.000 |"
