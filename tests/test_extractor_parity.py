"""Tests for the check of the faster browser extractor (#190), with a fake model."""

from collections.abc import Callable
from pathlib import Path

import numpy as np
import pytest
from helpers import make_sample

from sanket.extractor_parity import (
    CURRICULUM,
    ExtractorResult,
    as_dict,
    compare_extractors,
    curriculum_videos,
    left_hand_found,
    parity_name,
    steady_frames,
    summarize_extractors,
    without_missed_left_hand,
)
from sanket.include50 import FULL_MANIFEST, Video, load_manifest
from sanket.landmarks import LEFT_HAND, LEFT_SHOULDER, RIGHT_SHOULDER, LandmarkSample

CLASSES = ["sign_a", "sign_b"]
VIDEO = Video("A/1. sign_a/MVI_1.MOV", "sign_a", "val")
CURRICULUM_DOC = Path(__file__).resolve().parents[1] / "docs" / "web" / "curriculum.md"


def _video(rng: np.random.Generator, frames: int = 6) -> LandmarkSample:
    """A sample with both shoulders and the left hand in every frame."""
    sample = make_sample(rng, frames=frames, label="sign_a")
    sample.landmarks[:, LEFT_SHOULDER, :2] = [0.4, 0.5]
    sample.landmarks[:, RIGHT_SHOULDER, :2] = [0.6, 0.5]
    sample.mask[:, [LEFT_SHOULDER, RIGHT_SHOULDER]] = True
    sample.mask[:, LEFT_HAND] = True
    return sample


def _drop_left_hand(sample: LandmarkSample, frames: list[int]) -> LandmarkSample:
    landmarks, mask = sample.landmarks.copy(), sample.mask.copy()
    landmarks[frames, LEFT_HAND] = 0
    mask[frames, LEFT_HAND] = False
    return LandmarkSample(landmarks, mask, sample.label)


def _needs_left_hand(frames: int) -> Callable[[LandmarkSample], np.ndarray]:
    """A fake model: sign_a if the left hand is in at least ``frames`` frames, else sign_b."""

    def score(sample: LandmarkSample) -> np.ndarray:
        found = int(sample.mask[:, LEFT_HAND].any(axis=1).sum())
        return np.array([1.0, 0.0] if found >= frames else [0.0, 1.0], dtype=np.float32)

    return score


def test_the_curriculum_is_the_table_of_curriculum_md() -> None:
    rows = []
    for line in CURRICULUM_DOC.read_text(encoding="utf-8").splitlines():
        cells = [cell.strip() for cell in line.split("|")]
        if len(cells) > 8 and cells[1].isdigit():
            rows.append((cells[5], cells[4]))

    assert len(CURRICULUM) == 40
    assert list(CURRICULUM) == rows


def test_the_curriculum_videos_cover_all_40_signs_with_unique_names() -> None:
    videos = curriculum_videos(load_manifest(FULL_MANIFEST))

    assert len(videos) == 63
    assert {video.split for video in videos} == {"val"}
    assert len({(video.path.split("/")[0], video.label) for video in videos}) == 40
    names = [parity_name(video.path) for video in videos]
    assert len(set(names)) == len(names)
    stems = [Path(video.path).stem for video in videos]
    assert len(set(stems)) < len(stems)  # the bare video name would not be enough


def test_a_class_is_matched_with_its_category() -> None:
    videos = [
        Video("Greetings/48. Hello/MVI_1.MOV", "48. Hello", "val"),
        Video("Greetings/48. Hello/MVI_2.MOV", "48. Hello", "train"),
        Video("Other/48. Hello/MVI_3.MOV", "48. Hello", "val"),
        Video("Colours/48. Green/MVI_4.MOV", "48. Green", "val"),
    ]

    assert [video.path for video in curriculum_videos(videos)] == [
        "Greetings/48. Hello/MVI_1.MOV",
        "Colours/48. Green/MVI_4.MOV",
    ]


def test_parity_name_keeps_the_category_and_the_class_number() -> None:
    assert parity_name("Greetings/48. Hello/MVI_0039.MOV") == "Greetings-48-MVI_0039"
    assert parity_name("Days_and_Time/66. Sunday/MVI_1.mp4") == "Days_and_Time-66-MVI_1"


@pytest.mark.parametrize("path", ["MVI_1.MOV", "A/B/C/MVI_1.MOV", "A/Hello/MVI_1.MOV"])
def test_parity_name_refuses_other_paths(path: str) -> None:
    with pytest.raises(ValueError, match=r"expected|number"):
        parity_name(path)


def test_steady_frames_are_the_frames_the_page_reads(rng: np.random.Generator) -> None:
    sample = make_sample(rng, frames=23)
    sample.landmarks[:, 0, 0] = np.arange(23)

    kept = steady_frames(sample, 5)

    # The page reads frame i at (i + 0.5) / 5 s, which is source frame 5 i + 2 at 25 fps.
    assert kept.landmarks[:, 0, 0].tolist() == [2, 7, 12, 17, 22]
    assert kept.mask.shape == (5, 75)
    assert steady_frames(sample, 1).landmarks.shape == sample.landmarks.shape
    with pytest.raises(ValueError, match="step"):
        steady_frames(sample, 0)


def test_only_the_missed_left_hands_are_removed(rng: np.random.Generator) -> None:
    holistic = _drop_left_hand(_video(rng), [0])
    fast = _drop_left_hand(_video(rng), [0, 2, 4])

    stripped = without_missed_left_hand(holistic, fast)

    assert left_hand_found(stripped).tolist() == [False, True, False, True, False, True]
    assert not stripped.landmarks[[2, 4], LEFT_HAND].any()
    np.testing.assert_array_equal(stripped.landmarks[[1, 3, 5]], holistic.landmarks[[1, 3, 5]])
    assert left_hand_found(holistic)[2]  # the input is not changed


def test_extractors_with_different_frame_counts_are_refused(rng: np.random.Generator) -> None:
    with pytest.raises(ValueError, match="frames"):
        without_missed_left_hand(_video(rng, 6), _video(rng, 5))


def test_python_with_another_frame_count_is_refused(rng: np.random.Generator) -> None:
    browser = _video(rng, 6)

    with pytest.raises(ValueError, match="Python has 5 frames, Holistic 6"):
        compare_extractors(VIDEO, _video(rng, 5), browser, browser, CLASSES, _needs_left_hand(1))


def test_a_missed_left_hand_that_changes_the_sign_is_reported(rng: np.random.Generator) -> None:
    sample = _video(rng)
    fast = _drop_left_hand(sample, [0, 1, 2])

    result = compare_extractors(VIDEO, sample, sample, fast, CLASSES, _needs_left_hand(5))

    assert result.python.top1 == result.holistic.top1 == "sign_a"
    assert result.fast.top1 == "sign_b"
    assert result.holistic_without_missed.top1 == "sign_b"
    assert (result.holistic_left_frames, result.missed_left_frames) == (6, 3)
    assert result.differs
    assert as_dict(result)["differs"] is True


def test_the_summary_counts_agreement_and_missed_left_hands(rng: np.random.Generator) -> None:
    sample = _video(rng)
    same = compare_extractors(VIDEO, sample, sample, sample, CLASSES, _needs_left_hand(5))
    worse = compare_extractors(
        VIDEO, sample, sample, _drop_left_hand(sample, [0, 1]), CLASSES, _needs_left_hand(5)
    )

    summary = summarize_extractors([same, worse])

    assert summary["videos"] == 2
    assert summary["python_top1"] == summary["holistic_top1"] == 1.0
    assert summary["fast_top1"] == 0.5
    assert summary["fast_agrees_with_python"] == 0.5
    assert summary["fast_agrees_with_holistic"] == 0.5
    assert summary["holistic_agrees_with_python"] == 1.0
    assert summary["holistic_without_missed_top1"] == 0.5
    assert (summary["holistic_left_frames"], summary["missed_left_frames"]) == (12, 2)
    assert summary["missed_left_share"] == pytest.approx(2 / 12)
    assert summary["fast_left_hand"] == pytest.approx((1 + 4 / 6) / 2)
    assert summary["decision"] == "no-go"
    assert not same.differs


def test_go_when_pose_and_hand_is_at_most_10_points_below_python(
    rng: np.random.Generator,
) -> None:
    sample = _video(rng)
    good = compare_extractors(VIDEO, sample, sample, sample, CLASSES, _needs_left_hand(5))
    bad = compare_extractors(
        VIDEO, sample, sample, _drop_left_hand(sample, [0, 1]), CLASSES, _needs_left_hand(5)
    )

    assert summarize_extractors([good] * 9 + [bad])["decision"] == "go"
    assert summarize_extractors([good] * 8 + [bad] * 2)["decision"] == "no-go"


def test_unusable_landmarks_count_as_wrong(rng: np.random.Generator) -> None:
    sample = _video(rng)
    no_shoulders = LandmarkSample(
        np.zeros_like(sample.landmarks), np.zeros_like(sample.mask), "sign_a"
    )

    result = compare_extractors(VIDEO, sample, sample, no_shoulders, CLASSES, _needs_left_hand(1))
    summary = summarize_extractors([result])

    assert result.fast.top1 is None
    assert summary["fast_unusable"] == 1
    assert summary["fast_top1"] == 0.0
    assert summary["missed_left_share"] == 1.0


def test_no_go_when_a_python_video_cannot_be_scored(rng: np.random.Generator) -> None:
    sample = _video(rng)
    no_shoulders = LandmarkSample(
        np.zeros_like(sample.landmarks), np.zeros_like(sample.mask), "sign_a"
    )
    good = compare_extractors(VIDEO, sample, sample, sample, CLASSES, _needs_left_hand(1))
    unusable = compare_extractors(VIDEO, no_shoulders, sample, sample, CLASSES, _needs_left_hand(1))

    summary = summarize_extractors([good] * 19 + [unusable])

    # Pose + Hand is above Python here, but the reference is not complete.
    assert summary["fast_top1"] > summary["python_top1"]
    assert summary["python_unusable"] == 1
    assert summary["decision"] == "no-go"


def test_an_empty_summary_is_refused() -> None:
    with pytest.raises(ValueError, match="empty"):
        summarize_extractors([])


def test_no_left_hand_anywhere_gives_a_zero_share(rng: np.random.Generator) -> None:
    sample = _drop_left_hand(_video(rng), list(range(6)))
    result: ExtractorResult = compare_extractors(
        VIDEO, sample, sample, sample, CLASSES, _needs_left_hand(0)
    )

    assert summarize_extractors([result])["missed_left_share"] == 0.0
