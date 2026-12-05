import numpy as np
import pytest

from sanket.landmarks import (
    LEFT_HAND,
    LEFT_SHOULDER,
    NUM_LANDMARKS,
    POSE,
    RIGHT_HAND,
    RIGHT_SHOULDER,
    LandmarkSample,
)


def _arrays(frames: int = 4) -> tuple[np.ndarray, np.ndarray]:
    landmarks = np.ones((frames, 75, 3), dtype=np.float32)
    mask = np.ones((frames, 75), dtype=np.bool_)
    return landmarks, mask


def test_valid_sample_with_missing_points() -> None:
    landmarks, mask = _arrays()
    mask[:, LEFT_HAND] = False
    landmarks[:, LEFT_HAND] = 0

    sample = LandmarkSample(landmarks, mask, "hello")

    assert sample.landmarks.shape == (4, 75, 3)


def test_regions_cover_every_landmark_once() -> None:
    indices = np.arange(NUM_LANDMARKS)
    joined = np.concatenate([indices[POSE], indices[LEFT_HAND], indices[RIGHT_HAND]])

    np.testing.assert_array_equal(joined, indices)


@pytest.mark.parametrize(
    ("shape", "match"),
    [
        ((4, 75), "shape"),
        ((4, 74, 3), "shape"),
        ((4, 75, 2), "shape"),
        ((0, 75, 3), "at least one frame"),
    ],
)
def test_bad_landmark_shape(shape: tuple[int, ...], match: str) -> None:
    _, mask = _arrays()

    with pytest.raises(ValueError, match=match):
        LandmarkSample(np.zeros(shape, dtype=np.float32), mask, "hello")


def test_bad_mask_shape() -> None:
    landmarks, mask = _arrays()

    with pytest.raises(ValueError, match="mask must have shape"):
        LandmarkSample(landmarks, mask[:2], "hello")


def test_bad_types() -> None:
    landmarks, mask = _arrays()

    with pytest.raises(TypeError, match="landmarks must be a numpy array"):
        LandmarkSample(landmarks.tolist(), mask, "hello")
    with pytest.raises(TypeError, match="landmarks must have dtype float32"):
        LandmarkSample(landmarks.astype(np.float64), mask, "hello")
    with pytest.raises(TypeError, match="mask must have dtype bool"):
        LandmarkSample(landmarks, mask.astype(np.uint8), "hello")
    with pytest.raises(TypeError, match="label must be a str"):
        LandmarkSample(landmarks, mask, 3)


@pytest.mark.parametrize("value", [np.nan, np.inf, -np.inf])
def test_non_finite_values(value: float) -> None:
    landmarks, mask = _arrays()
    landmarks[0, 0, 0] = value

    with pytest.raises(ValueError, match="NaN or inf"):
        LandmarkSample(landmarks, mask, "hello")


def test_missing_point_must_be_zero() -> None:
    landmarks, mask = _arrays()
    mask[0, 0] = False

    with pytest.raises(ValueError, match="zero where mask is false"):
        LandmarkSample(landmarks, mask, "hello")


@pytest.mark.parametrize("label", ["", "   "])
def test_empty_label(label: str) -> None:
    landmarks, mask = _arrays()

    with pytest.raises(ValueError, match="label must not be empty"):
        LandmarkSample(landmarks, mask, label)


def test_shoulders_are_inside_pose_region() -> None:
    indices = np.arange(NUM_LANDMARKS)[POSE]

    assert LEFT_SHOULDER in indices
    assert RIGHT_SHOULDER in indices
    assert LEFT_SHOULDER != RIGHT_SHOULDER
