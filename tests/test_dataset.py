from pathlib import Path

import numpy as np
import pytest
from helpers import make_sample

from sanket.dataset import landmark_path, load_split
from sanket.extraction import save_sample
from sanket.include50 import Video
from sanket.landmarks import LEFT_SHOULDER, RIGHT_SHOULDER, LandmarkSample

VIDEOS = [
    Video("Cat/a/one.MOV", "a", "train"),
    Video("Cat/b/two.MOV", "b", "train"),
    Video("Cat/a/three.MOV", "a", "val"),
    Video("Cat/b/four.MOV", "b", "test"),
]


def _write_all(root: Path, rng: np.random.Generator) -> None:
    for video in VIDEOS:
        save_sample(make_sample(rng, label=video.label), landmark_path(root, video))


def _without_shoulder(rng: np.random.Generator, label: str) -> LandmarkSample:
    """Sample in which the left shoulder is never detected."""
    base = make_sample(rng, label=label)
    landmarks = base.landmarks.copy()
    mask = base.mask.copy()
    mask[:, LEFT_SHOULDER] = False
    landmarks[~mask] = 0
    return LandmarkSample(landmarks, mask, label)


def test_returns_normalised_samples_of_the_split_only(
    tmp_path: Path, rng: np.random.Generator
) -> None:
    _write_all(tmp_path, rng)

    samples, skipped = load_split(tmp_path, VIDEOS, "train")

    assert [sample.label for sample in samples] == ["a", "b"]
    assert skipped == []
    for sample in samples:
        left = sample.landmarks[:, LEFT_SHOULDER, :2]
        right = sample.landmarks[:, RIGHT_SHOULDER, :2]
        width = np.linalg.norm(left - right, axis=1)
        assert np.median(width) == pytest.approx(1.0, rel=1e-5)


def test_train_video_that_cannot_be_normalised_is_skipped_and_reported(
    tmp_path: Path, rng: np.random.Generator
) -> None:
    _write_all(tmp_path, rng)
    save_sample(_without_shoulder(rng, "a"), landmark_path(tmp_path, VIDEOS[0]))

    samples, skipped = load_split(tmp_path, VIDEOS, "train")

    assert [sample.label for sample in samples] == ["b"]
    assert skipped == [VIDEOS[0].path]


@pytest.mark.parametrize(("split", "index"), [("val", 2), ("test", 3)])
def test_val_or_test_video_that_cannot_be_normalised_raises(
    tmp_path: Path, rng: np.random.Generator, split: str, index: int
) -> None:
    _write_all(tmp_path, rng)
    label = VIDEOS[index].label
    save_sample(_without_shoulder(rng, label), landmark_path(tmp_path, VIDEOS[index]))

    with pytest.raises(ValueError, match=VIDEOS[index].path):
        load_split(tmp_path, VIDEOS, split)


def test_label_in_file_must_match_the_manifest(tmp_path: Path, rng: np.random.Generator) -> None:
    _write_all(tmp_path, rng)
    save_sample(make_sample(rng, label="b"), landmark_path(tmp_path, VIDEOS[0]))

    with pytest.raises(ValueError, match="label mismatch"):
        load_split(tmp_path, VIDEOS, "train")


def test_missing_file_raises(tmp_path: Path) -> None:
    with pytest.raises(FileNotFoundError):
        load_split(tmp_path, VIDEOS, "train")


def test_unknown_split_raises(tmp_path: Path) -> None:
    with pytest.raises(ValueError, match="unknown split"):
        load_split(tmp_path, VIDEOS, "dev")
