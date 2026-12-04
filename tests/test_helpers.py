import numpy as np
import pytest
from helpers import assert_finite_array, make_batch, make_sample

from sanket.landmarks import LandmarkSample


def test_sample_fixture(sample: LandmarkSample) -> None:
    assert_finite_array(sample.landmarks, (8, 75, 3), np.float32)
    assert sample.mask.all()


def test_batch_has_variable_lengths_and_missing_points(batch: list[LandmarkSample]) -> None:
    assert [len(s.landmarks) for s in batch] == [5, 8, 12]
    assert [s.label for s in batch] == ["sign_0", "sign_1", "sign_2"]
    assert all(s.mask.any() and not s.mask.all() for s in batch)


def test_same_seed_gives_identical_samples() -> None:
    first = make_batch(np.random.default_rng(1))
    second = make_batch(np.random.default_rng(1))

    for a, b in zip(first, second, strict=True):
        np.testing.assert_array_equal(a.landmarks, b.landmarks)
        np.testing.assert_array_equal(a.mask, b.mask)
        assert a.label == b.label


def test_different_seeds_give_different_samples() -> None:
    first = make_sample(np.random.default_rng(1))
    second = make_sample(np.random.default_rng(2))

    assert not np.array_equal(first.landmarks, second.landmarks)


@pytest.mark.parametrize(
    ("array", "match"),
    [
        (np.zeros(3, dtype=np.float32), "expected shape"),
        (np.zeros(2, dtype=np.float64), "expected dtype"),
        (np.array([0.0, np.nan], dtype=np.float32), "NaN or inf"),
        (np.array([0.0, np.inf], dtype=np.float32), "NaN or inf"),
    ],
)
def test_assert_finite_array_rejects(array: np.ndarray, match: str) -> None:
    with pytest.raises(AssertionError, match=match):
        assert_finite_array(array, (2,), np.float32)
