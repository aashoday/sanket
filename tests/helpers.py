"""Synthetic data and array checks shared by the tests."""

import numpy as np

from sanket.landmarks import NUM_COORDS, NUM_LANDMARKS, LandmarkSample


def make_sample(
    rng: np.random.Generator,
    frames: int = 8,
    missing: float = 0.0,
    label: str = "sign_0",
) -> LandmarkSample:
    """Random sample in which each point is missing with probability ``missing``."""
    shape = (frames, NUM_LANDMARKS, NUM_COORDS)
    landmarks = rng.random(shape, dtype=np.float32)
    mask = rng.random(shape[:2]) >= missing
    landmarks[~mask] = 0
    return LandmarkSample(landmarks, mask, label)


def make_batch(
    rng: np.random.Generator,
    lengths: tuple[int, ...] = (5, 8, 12),
    missing: float = 0.2,
) -> list[LandmarkSample]:
    """One sample per length, labelled ``sign_0``, ``sign_1`` and so on."""
    return [
        make_sample(rng, frames, missing, label=f"sign_{index}")
        for index, frames in enumerate(lengths)
    ]


def assert_finite_array(array: object, shape: tuple[int, ...], dtype: type) -> None:
    """Check shape, dtype and finiteness of anything NumPy can convert."""
    values = np.asarray(array)
    assert values.shape == shape, f"expected shape {shape}, got {values.shape}"
    assert values.dtype == dtype, f"expected dtype {np.dtype(dtype)}, got {values.dtype}"
    assert np.isfinite(values).all(), "array contains NaN or inf"
