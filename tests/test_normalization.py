import numpy as np
import pytest
from helpers import assert_finite_array, make_sample

from sanket.landmarks import LEFT_SHOULDER, RIGHT_SHOULDER, LandmarkSample
from sanket.normalization import normalize

FRAMES = 6
WIDTH = 0.2  # x distance between the shoulders in the test samples


def _sample_with_shoulders(rng: np.random.Generator) -> LandmarkSample:
    """Complete sample with both shoulders still: midpoint (0.5, 0.5), z 0.1."""
    sample = make_sample(rng, frames=FRAMES)
    sample.landmarks[:, LEFT_SHOULDER] = (0.5 - WIDTH / 2, 0.5, 0.1)
    sample.landmarks[:, RIGHT_SHOULDER] = (0.5 + WIDTH / 2, 0.5, 0.1)
    return sample


def _copy(sample: LandmarkSample) -> LandmarkSample:
    return LandmarkSample(sample.landmarks.copy(), sample.mask.copy(), sample.label)


def _remove(sample: LandmarkSample, frames: object, point: int) -> None:
    """Mark a point as not detected in the given frames."""
    sample.mask[frames, point] = False
    sample.landmarks[frames, point] = 0


def _transformed(sample: LandmarkSample, shift_xy: float, scale: float) -> LandmarkSample:
    landmarks = sample.landmarks * scale
    landmarks[..., :2] += shift_xy
    landmarks = landmarks.astype(np.float32)
    landmarks[~sample.mask] = 0
    return LandmarkSample(landmarks, sample.mask, sample.label)


def test_xy_is_centred_and_scaled_and_z_is_only_scaled(rng: np.random.Generator) -> None:
    result = normalize(_sample_with_shoulders(rng))

    left = result.landmarks[:, LEFT_SHOULDER]
    right = result.landmarks[:, RIGHT_SHOULDER]
    np.testing.assert_allclose((left + right)[:, :2] / 2, 0, atol=1e-6)
    np.testing.assert_allclose(np.linalg.norm((left - right)[:, :2], axis=1), 1, rtol=1e-5)
    np.testing.assert_allclose(left[:, 2], 0.1 / WIDTH, rtol=1e-5)  # not centred


@pytest.mark.parametrize("shift", [0.25, -0.7])
def test_shifting_x_and_y_does_not_change_the_result(
    rng: np.random.Generator, shift: float
) -> None:
    sample = _sample_with_shoulders(rng)

    expected = normalize(sample)
    result = normalize(_transformed(sample, shift_xy=shift, scale=1.0))

    np.testing.assert_allclose(result.landmarks, expected.landmarks, atol=1e-5)
    np.testing.assert_array_equal(result.mask, expected.mask)


@pytest.mark.parametrize("scale", [0.5, 2.0, 7.0])
def test_scaling_does_not_change_the_result(rng: np.random.Generator, scale: float) -> None:
    sample = _sample_with_shoulders(rng)

    expected = normalize(sample)
    result = normalize(_transformed(sample, shift_xy=0.0, scale=scale))

    np.testing.assert_allclose(result.landmarks, expected.landmarks, atol=1e-5)
    np.testing.assert_array_equal(result.mask, expected.mask)


def test_movement_between_frames_is_preserved(rng: np.random.Generator) -> None:
    sample = _sample_with_shoulders(rng)
    step = 0.05  # the body drifts right by 0.05 per frame
    drift = step * np.arange(FRAMES, dtype=np.float32)
    sample.landmarks[:, :, 0] += drift[:, None]
    sample.landmarks[~sample.mask] = 0

    result = normalize(sample)

    midpoint_x = (
        result.landmarks[:, LEFT_SHOULDER, 0] + result.landmarks[:, RIGHT_SHOULDER, 0]
    ) / 2
    expected = (drift - np.median(drift)) / WIDTH  # one video-level centre
    np.testing.assert_allclose(midpoint_x, expected, atol=1e-5)
    assert not np.allclose(midpoint_x, midpoint_x[0])


@pytest.mark.parametrize("missing", [LEFT_SHOULDER, RIGHT_SHOULDER])
def test_frame_with_a_missing_shoulder_keeps_its_other_points(
    rng: np.random.Generator, missing: int
) -> None:
    full = _sample_with_shoulders(rng)
    sample = _copy(full)
    _remove(sample, 2, missing)

    result = normalize(sample)
    expected = normalize(full)

    np.testing.assert_array_equal(result.mask, sample.mask)
    kept = np.arange(sample.mask.shape[1]) != missing
    np.testing.assert_allclose(result.landmarks[2, kept], expected.landmarks[2, kept], atol=1e-6)
    assert result.landmarks[2, kept].any()
    assert not result.landmarks[2, missing].any()


def test_missing_points_stay_zero(rng: np.random.Generator) -> None:
    sample = _sample_with_shoulders(rng)
    sample.mask[:, 40:] = False
    sample.landmarks[~sample.mask] = 0

    result = normalize(sample)

    assert not result.landmarks[~result.mask].any()
    np.testing.assert_array_equal(result.mask[:, 40:], False)


def test_one_degenerate_frame_does_not_change_the_scale(rng: np.random.Generator) -> None:
    full = _sample_with_shoulders(rng)
    sample = _copy(full)
    sample.landmarks[3, RIGHT_SHOULDER] = sample.landmarks[3, LEFT_SHOULDER]

    result = normalize(sample)
    expected = normalize(full)

    assert_finite_array(result.landmarks, sample.landmarks.shape, np.float32)
    others = [0, 1, 2, 4, 5]
    np.testing.assert_allclose(result.landmarks[others], expected.landmarks[others], atol=1e-6)


@pytest.mark.parametrize("case", ["no_shoulders", "never_both"])
def test_no_frame_with_both_shoulders_raises(rng: np.random.Generator, case: str) -> None:
    sample = _sample_with_shoulders(rng)
    if case == "no_shoulders":
        _remove(sample, slice(None), LEFT_SHOULDER)
        _remove(sample, slice(None), RIGHT_SHOULDER)
    else:
        _remove(sample, slice(0, 3), LEFT_SHOULDER)
        _remove(sample, slice(3, None), RIGHT_SHOULDER)

    with pytest.raises(ValueError, match="no frame has both shoulders"):
        normalize(sample)


def test_too_small_shoulder_width_raises(rng: np.random.Generator) -> None:
    sample = _sample_with_shoulders(rng)
    sample.landmarks[:, RIGHT_SHOULDER] = sample.landmarks[:, LEFT_SHOULDER]

    with pytest.raises(ValueError, match="too small"):
        normalize(sample)


def test_input_is_not_modified_and_label_and_mask_are_kept(rng: np.random.Generator) -> None:
    sample = _sample_with_shoulders(rng)
    landmarks, mask = sample.landmarks.copy(), sample.mask.copy()

    result = normalize(sample)

    np.testing.assert_array_equal(sample.landmarks, landmarks)
    np.testing.assert_array_equal(sample.mask, mask)
    np.testing.assert_array_equal(result.mask, mask)
    assert result.mask is not sample.mask
    assert result.label == sample.label
    assert result.landmarks.dtype == np.float32
