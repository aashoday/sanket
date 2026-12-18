"""Tests for the browser and Python landmark comparison, with a fake model."""

import json
from collections.abc import Callable
from pathlib import Path

import numpy as np
import pytest
from helpers import make_sample

from sanket.landmarks import LEFT_HAND, LEFT_SHOULDER, RIGHT_HAND, RIGHT_SHOULDER, LandmarkSample
from sanket.parity import (
    VideoResult,
    biggest_differences,
    compare_video,
    hand_rates,
    load_browser_sample,
    softmax,
    summarize,
)

CLASSES = ["sign_a", "sign_b", "sign_c"]


def _video(rng: np.random.Generator, frames: int = 6) -> LandmarkSample:
    """A sample with both shoulders in every frame, so it can be normalised."""
    sample = make_sample(rng, frames=frames)
    sample.landmarks[:, LEFT_SHOULDER, :2] = [0.4, 0.5]
    sample.landmarks[:, RIGHT_SHOULDER, :2] = [0.6, 0.5]
    return sample


def _picks(index: int) -> Callable[[LandmarkSample], np.ndarray]:
    """A fake model that always gives class ``index`` the highest score."""

    def score(sample: LandmarkSample) -> np.ndarray:
        scores = np.zeros(len(CLASSES), dtype=np.float32)
        scores[index] = 2.0
        return scores

    return score


def test_browser_json_is_read_like_a_python_sample(
    tmp_path: Path, rng: np.random.Generator
) -> None:
    sample = _video(rng)
    path = tmp_path / "MVI_1.json"
    path.write_text(
        json.dumps(
            {"landmarks": sample.landmarks.tolist(), "mask": sample.mask.tolist(), "label": ""}
        )
    )

    loaded = load_browser_sample(path, "sign_b")

    assert loaded.label == "sign_b"
    np.testing.assert_allclose(loaded.landmarks, sample.landmarks)
    np.testing.assert_array_equal(loaded.mask, sample.mask)


@pytest.mark.parametrize(
    ("landmarks", "mask", "message"),
    [
        ([], [], "frames x 75 x 3"),
        ([[[0, 0, 0]] * 75], [[True] * 74], "mask must be"),
    ],
)
def test_browser_json_with_a_bad_shape_is_rejected(
    tmp_path: Path, landmarks: list[object], mask: list[object], message: str
) -> None:
    path = tmp_path / "bad.json"
    path.write_text(json.dumps({"landmarks": landmarks, "mask": mask}))

    with pytest.raises(ValueError, match=message):
        load_browser_sample(path, "sign_a")


def test_hand_rates_count_frames_with_any_hand_point(rng: np.random.Generator) -> None:
    sample = _video(rng, frames=4)
    sample.mask[:, LEFT_HAND] = False
    sample.landmarks[:, LEFT_HAND] = 0
    sample.mask[0, LEFT_HAND.start] = True  # one point in one frame
    sample.mask[:2, RIGHT_HAND] = False
    sample.landmarks[:2, RIGHT_HAND] = 0

    assert hand_rates(sample) == (0.25, 0.5)


def test_softmax_sums_to_one() -> None:
    probabilities = softmax(np.array([1.0, 2.0, 3.0]))

    assert probabilities.sum() == pytest.approx(1.0)
    assert probabilities.argmax() == 2


def test_compare_video_scores_both_and_finds_disagreement(rng: np.random.Generator) -> None:
    python, browser = _video(rng), _video(rng)
    calls = iter([_picks(1), _picks(2)])

    def score(sample: LandmarkSample) -> np.ndarray:
        return next(calls)(sample)

    result = compare_video("a/MVI_1.MOV", "sign_b", python, browser, CLASSES, score)

    assert result.python.top1 == "sign_b"
    assert result.browser.top1 == "sign_c"
    assert not result.agree
    assert result.drop == pytest.approx(
        result.python.true_probability - result.browser.true_probability
    )
    assert result.drop > 0


def test_browser_landmarks_without_shoulders_count_as_unusable(rng: np.random.Generator) -> None:
    python, browser = _video(rng), _video(rng)
    browser.mask[:, LEFT_SHOULDER] = False
    browser.landmarks[:, LEFT_SHOULDER] = 0

    result = compare_video("a/MVI_1.MOV", "sign_a", python, browser, CLASSES, _picks(0))

    assert result.browser.top1 is None
    assert result.browser.true_probability == 0.0
    assert result.python.top1 == "sign_a"


def test_two_unusable_samples_do_not_agree(rng: np.random.Generator) -> None:
    python, browser = _video(rng), _video(rng)
    for sample in (python, browser):
        sample.mask[:, LEFT_SHOULDER] = False
        sample.landmarks[:, LEFT_SHOULDER] = 0

    result = compare_video("a/MVI_1.MOV", "sign_a", python, browser, CLASSES, _picks(0))

    assert result.python.top1 is None
    assert result.browser.top1 is None
    assert not result.agree


def test_a_model_with_the_wrong_number_of_scores_is_rejected(rng: np.random.Generator) -> None:
    with pytest.raises(ValueError, match="3 scores"):
        compare_video(
            "a/MVI_1.MOV", "sign_a", _video(rng), _video(rng), CLASSES, lambda _: np.zeros(2)
        )


def _results(rng: np.random.Generator, browser_right: list[bool]) -> list[VideoResult]:
    """Python always right; the browser right where ``browser_right`` says so."""
    results = []
    for index, right in enumerate(browser_right):
        calls = iter([_picks(0), _picks(0 if right else 1)])
        results.append(
            compare_video(
                f"a/MVI_{index}.MOV",
                "sign_a",
                _video(rng),
                _video(rng),
                CLASSES,
                lambda sample, calls=calls: next(calls)(sample),
            )
        )
    return results


def test_summary_goes_when_the_browser_is_within_ten_points(rng: np.random.Generator) -> None:
    summary = summarize(_results(rng, [True] * 9 + [False]))

    assert summary["python_top1"] == 1.0
    assert summary["browser_top1"] == pytest.approx(0.9)
    assert summary["top1_agreement"] == pytest.approx(0.9)
    assert summary["decision"] == "go"


def test_summary_stops_when_the_browser_is_more_than_ten_points_lower(
    rng: np.random.Generator,
) -> None:
    summary = summarize(_results(rng, [True] * 8 + [False] * 2))

    assert summary["browser_top1"] == pytest.approx(0.8)
    assert summary["decision"] == "no-go"


def test_summary_rejects_no_results() -> None:
    with pytest.raises(ValueError, match="empty"):
        summarize([])


def test_biggest_differences_come_first(rng: np.random.Generator) -> None:
    results = _results(rng, [True, False, True])

    worst = biggest_differences(results, 1)

    assert [r.path for r in worst] == ["a/MVI_1.MOV"]


def test_biggest_differences_include_browser_improvements(rng: np.random.Generator) -> None:
    lower = _results(rng, [False])[0]  # browser lowers p(sign)
    higher = VideoResult("a/MVI_9.MOV", "sign_a", lower.browser, lower.python)
    small = _results(rng, [True])[0]

    worst = biggest_differences([small, lower, higher], 2)

    assert higher.drop == pytest.approx(-lower.drop)
    assert {r.path for r in worst} == {lower.path, higher.path}
