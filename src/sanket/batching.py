"""Collate landmark samples of different lengths into one batch."""

from collections.abc import Sequence
from dataclasses import dataclass

import numpy as np

from sanket.landmarks import NUM_COORDS, NUM_LANDMARKS, LandmarkSample


@dataclass(frozen=True, eq=False)
class Batch:
    """Zero-padded batch.

    Parameters
    ----------
    landmarks : np.ndarray
        ``float32`` array of shape ``(batch, max_frames, 75, 3)``.
    mask : np.ndarray
        ``bool`` array of shape ``(batch, max_frames, 75)``, false in padding.
    lengths : np.ndarray
        ``int64`` array of shape ``(batch,)`` with the frame count of each sample.
    targets : np.ndarray
        ``int64`` array of shape ``(batch,)`` with the class index of each sample.
    """

    landmarks: np.ndarray
    mask: np.ndarray
    lengths: np.ndarray
    targets: np.ndarray


def collate(samples: Sequence[LandmarkSample], classes: Sequence[str]) -> Batch:
    """Pad samples to a common length and turn their labels into class indices.

    Parameters
    ----------
    samples : sequence of LandmarkSample
        At least one sample. Their order is kept.
    classes : sequence of str
        Unique class labels. A label's position is its class index.
    """
    if not samples:
        raise ValueError("samples must not be empty")
    index = {label: position for position, label in enumerate(classes)}
    if len(index) != len(classes):
        raise ValueError("classes must not contain duplicates")
    unknown = sorted({sample.label for sample in samples} - index.keys())
    if unknown:
        raise ValueError(f"unknown labels: {unknown}")

    lengths = np.array([len(sample.landmarks) for sample in samples], dtype=np.int64)
    size = (len(samples), int(lengths.max()), NUM_LANDMARKS)
    landmarks = np.zeros((*size, NUM_COORDS), dtype=np.float32)
    mask = np.zeros(size, dtype=np.bool_)
    for row, sample in enumerate(samples):
        landmarks[row, : lengths[row]] = sample.landmarks
        mask[row, : lengths[row]] = sample.mask
    targets = np.array([index[sample.label] for sample in samples], dtype=np.int64)
    return Batch(landmarks, mask, lengths, targets)
