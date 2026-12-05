import numpy as np
import pytest
from helpers import assert_finite_array, make_sample

from sanket.landmarks import LEFT_SHOULDER, RIGHT_SHOULDER, LandmarkSample
from sanket.normalization import normalize


def _sample_with_shoulders(rng: np.random.Generator, frames: int = 6) -> LandmarkSample:
    """Complete sample whose shoulders are clearly apart (width 0.2 in x)."""
    sample = make_sample(rng, frames=frames)
    sample.landmarks[:, LEFT_SHOULDER] = (0.4, 0.5, 0.1)
    sample.landmarks[:, RIGHT_SHOULDER] = (0.6, 0.5, 0.1)
    return sample


def _transformed(sample: LandmarkSample, shift: float, scale: float) -> LandmarkSample:
    landmarks = (sample.landmarks * scale + shift).astype(np.float32)
    landmarks[~sample.mask] = 0
    return LandmarkSample(landmarks, sample.mask, sample.label)


def test_output_is_centred_and_scaled(rng: np.random.Generator) -> None:
    result = normalize(_sample_with_shoulders(rng))

    left = result.landmarks[:, LEFT_SHOULDER]
    right = result.landmarks[:, RIGHT_SHOULDER]
    np.testing.assert_allclose((left + right) / 2, 0, atol=1e-6)
    np.testing.assert_allclose(np.linalg.norm((left - right)[:, :2], axis=1), 1, rtol=1e-5)


@pytest.mark.parametrize("shift", [0.25, -0.7])
def test_shifting_does_not_change_the_result(rng: np.random.Generator, shift: float) -> None:
    sample = _sample_with_shoulders(rng)

    expected = normalize(sample)
    result = normalize(_transformed(sample, shift=shift, scale=1.0))

    np.testing.assert_allclose(result.landmarks, expected.landmarks, atol=1e-5)
    np.testing.assert_array_equal(result.mask, expected.mask)


@pytest.mark.parametrize("scale", [0.5, 2.0, 7.0])
def test_scaling_does_not_change_the_result(rng: np.random.Generator, scale: float) -> None:
    sample = _sample_with_shoulders(rng)

    expected = normalize(sample)
    result = normalize(_transformed(sample, shift=0.0, scale=scale))

    np.testing.assert_allclose(result.landmarks, expected.landmarks, atol=1e-5)
    np.testing.assert_array_equal(result.mask, expected.mask)


def test_missing_points_stay_zero(rng: np.random.Generator) -> None:
    sample = _sample_with_shoulders(rng)
    sample.mask[:, 40:] = False
    sample.landmarks[~sample.mask] = 0

    result = normalize(sample)

    assert not result.landmarks[~result.mask].any()
    np.testing.assert_array_equal(result.mask[:, 40:], False)


@pytest.mark.parametrize("missing", [LEFT_SHOULDER, RIGHT_SHOULDER])
def test_frame_with_a_missing_shoulder_becomes_missing(
    rng: np.random.Generator, missing: int
) -> None:
    sample = _sample_with_shoulders(rng)
    sample.mask[2, missing] = False
    sample.landmarks[2, missing] = 0

    result = normalize(sample)

    assert_finite_array(result.landmarks, sample.landmarks.shape, np.float32)
    assert not result.mask[2].any()
    assert not result.landmarks[2].any()
    assert result.mask[[0, 1, 3, 4, 5]][:, LEFT_SHOULDER].all()


def test_all_shoulders_missing_gives_finite_empty_sample(rng: np.random.Generator) -> None:
    sample = _sample_with_shoulders(rng)
    sample.mask[:, [LEFT_SHOULDER, RIGHT_SHOULDER]] = False
    sample.landmarks[:, [LEFT_SHOULDER, RIGHT_SHOULDER]] = 0

    result = normalize(sample)

    assert_finite_array(result.landmarks, sample.landmarks.shape, np.float32)
    assert not result.mask.any()


def test_shoulders_at_the_same_point_do_not_divide_by_zero(rng: np.random.Generator) -> None:
    sample = _sample_with_shoulders(rng)
    sample.landmarks[3, RIGHT_SHOULDER] = sample.landmarks[3, LEFT_SHOULDER]

    result = normalize(sample)

    assert_finite_array(result.landmarks, sample.landmarks.shape, np.float32)
    assert not result.mask[3].any()


def test_input_is_not_modified_and_label_is_kept(rng: np.random.Generator) -> None:
    sample = _sample_with_shoulders(rng)
    landmarks, mask = sample.landmarks.copy(), sample.mask.copy()

    result = normalize(sample)

    np.testing.assert_array_equal(sample.landmarks, landmarks)
    np.testing.assert_array_equal(sample.mask, mask)
    assert result.label == sample.label
    assert result.landmarks.dtype == np.float32
