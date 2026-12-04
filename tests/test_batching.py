import numpy as np
import pytest
from helpers import assert_finite_array

from sanket.batching import collate
from sanket.landmarks import LandmarkSample

CLASSES = ["sign_0", "sign_1", "sign_2"]


def test_shapes_and_dtypes(batch: list[LandmarkSample]) -> None:
    result = collate(batch, CLASSES)

    assert_finite_array(result.landmarks, (3, 12, 75, 3), np.float32)
    assert_finite_array(result.mask, (3, 12, 75), np.bool_)
    assert_finite_array(result.lengths, (3,), np.int64)
    assert_finite_array(result.targets, (3,), np.int64)


def test_values_are_kept_and_padding_is_zero(batch: list[LandmarkSample]) -> None:
    result = collate(batch, CLASSES)

    assert result.lengths.tolist() == [5, 8, 12]
    for row, sample in enumerate(batch):
        length = result.lengths[row]
        np.testing.assert_array_equal(result.landmarks[row, :length], sample.landmarks)
        np.testing.assert_array_equal(result.mask[row, :length], sample.mask)
        assert not result.landmarks[row, length:].any()
        assert not result.mask[row, length:].any()


def test_targets_follow_class_order(batch: list[LandmarkSample]) -> None:
    result = collate(batch, ["sign_2", "unused", "sign_0", "sign_1"])

    assert result.targets.tolist() == [2, 3, 0]


def test_empty_batch() -> None:
    with pytest.raises(ValueError, match="must not be empty"):
        collate([], CLASSES)


def test_unknown_label(batch: list[LandmarkSample]) -> None:
    with pytest.raises(ValueError, match=r"unknown labels: \['sign_2'\]"):
        collate(batch, CLASSES[:2])


def test_duplicate_classes(batch: list[LandmarkSample]) -> None:
    with pytest.raises(ValueError, match="duplicates"):
        collate(batch, [*CLASSES, "sign_0"])
