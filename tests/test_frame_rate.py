from collections.abc import Sequence

import numpy as np
import pytest
from helpers import make_sample

from sanket.frame_rate import (
    Result,
    Setting,
    augment_frame_rate,
    cut,
    drop,
    every_kth,
    interpolate,
    kept_frames,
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


def _two_frames(first: float, second: float) -> LandmarkSample:
    """Two kept frames where every coordinate is ``first``, then ``second``."""
    landmarks = np.stack([np.full((75, 3), first), np.full((75, 3), second)]).astype(np.float32)
    return LandmarkSample(landmarks, np.ones((2, 75), dtype=bool), "sign_a")


def test_interpolate_fills_the_gap_on_a_straight_line() -> None:
    result = interpolate(_two_frames(1.0, 3.0), np.array([10, 14]))

    assert len(result.landmarks) == 5
    np.testing.assert_allclose(result.landmarks[:, 0, 0], [1.0, 1.5, 2.0, 2.5, 3.0])
    assert result.mask.all()
    assert result.landmarks.dtype == np.float32


def test_interpolate_needs_both_neighbours_for_a_filled_point() -> None:
    sample = _two_frames(1.0, 3.0)
    sample.mask[1, 40] = False
    sample.landmarks[1, 40] = 0

    result = interpolate(sample, np.array([0, 3]))

    assert result.mask[:, 40].tolist() == [True, False, False, False]
    np.testing.assert_array_equal(result.landmarks[1:, 40], 0)
    np.testing.assert_allclose(result.landmarks[0, 40], 1.0)  # a kept frame stays as it is


def test_interpolate_keeps_uneven_gaps_at_their_times() -> None:
    sample = _numbered(3)  # kept frames with x = 0, 1 and 2
    result = interpolate(sample, np.array([0, 1, 4]))

    np.testing.assert_allclose(result.landmarks[:, 0, 0], [0, 1, 4 / 3, 5 / 3, 2], rtol=1e-6)


def test_interpolate_with_one_frame_returns_a_copy() -> None:
    sample = _numbered(1)

    result = interpolate(sample, np.array([7]))

    np.testing.assert_array_equal(result.landmarks, sample.landmarks)
    assert result.landmarks is not sample.landmarks


@pytest.mark.parametrize("times", [[0], [0, 0], [3, 1], []])
def test_interpolate_rejects_bad_times(times: list[int]) -> None:
    sample = _numbered(max(len(times), 2))  # [0] and [] do not match 2 frames

    with pytest.raises(ValueError, match="times"):
        interpolate(sample, np.array(times, dtype=np.int64))


def test_kept_frames_match_the_cuts() -> None:
    rng = np.random.default_rng(2)

    assert kept_frames(11, Setting(5, False), rng).tolist() == [0, 5, 10]
    uneven = kept_frames(11, Setting(5, True), rng)
    assert len(uneven) == 3
    assert uneven.tolist() == sorted(set(uneven.tolist()))


def test_interpolated_study_brings_back_the_frame_count(rng: np.random.Generator) -> None:
    samples = [_sample(rng, 31, label) for label in CLASSES]

    results = run_study(samples, CLASSES, _perfect_scorer, steps=(1, 5), interpolated=True)

    assert all(result.interpolated for result in results)
    frames = {result.setting: result.mean_frames for result in results}
    assert frames["all frames"] == frames["even 1/5"] == 31  # frames 0 to 30
    assert frames["random 1/5"] <= 31


def test_interpolation_does_not_change_the_plain_study(rng: np.random.Generator) -> None:
    samples = [_sample(rng, 31, label) for label in CLASSES]

    plain = run_study(samples, CLASSES, _perfect_scorer, steps=(1, 5))

    assert not any(result.interpolated for result in plain)
    assert [result.mean_frames for result in plain] == [31, 7, 7]


def test_augmentation_keeps_a_random_lower_rate_in_order() -> None:
    sample = _numbered(30)
    rng = np.random.default_rng(0)

    counts = set()
    for _ in range(200):
        result = augment_frame_rate(sample, rng, max_step=6)
        numbers = _frame_numbers(result)
        assert numbers == sorted(set(numbers))
        counts.add(len(numbers))

    assert counts == {30, 15, 10, 8, 6, 5}  # steps 1 to 6: ceil(30 / k) frames


def test_augmentation_with_step_one_changes_nothing() -> None:
    sample = _numbered(9)

    assert augment_frame_rate(sample, np.random.default_rng(0), max_step=1) is sample


def test_augmentation_rejects_a_bad_step() -> None:
    with pytest.raises(ValueError, match="max_step"):
        augment_frame_rate(_numbered(9), np.random.default_rng(0), max_step=0)
