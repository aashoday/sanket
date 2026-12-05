"""Pose landmark sample format and validation."""

from dataclasses import dataclass

import numpy as np

NUM_POSE = 33
NUM_HAND = 21
NUM_LANDMARKS = NUM_POSE + 2 * NUM_HAND
NUM_COORDS = 3

# Positions along the landmark axis.
POSE = slice(0, NUM_POSE)
LEFT_HAND = slice(NUM_POSE, NUM_POSE + NUM_HAND)
RIGHT_HAND = slice(NUM_POSE + NUM_HAND, NUM_LANDMARKS)

# Pose landmark indices of the shoulders (MediaPipe Pose numbering).
LEFT_SHOULDER = 11
RIGHT_SHOULDER = 12


@dataclass(frozen=True, eq=False)
class LandmarkSample:
    """One isolated sign as a sequence of pose landmarks.

    Parameters
    ----------
    landmarks : np.ndarray
        ``float32`` array of shape ``(frames, 75, 3)`` holding x, y, z.
    mask : np.ndarray
        ``bool`` array of shape ``(frames, 75)``, true where a point was detected.
        Points that were not detected must be zeros.
    label : str
        Non-empty name of the sign.

    The sample is validated when it is created. The arrays are not copied, so
    changing them afterwards is not re-checked.
    """

    landmarks: np.ndarray
    mask: np.ndarray
    label: str

    def __post_init__(self) -> None:
        _check_array("landmarks", self.landmarks, np.float32)
        _check_array("mask", self.mask, np.bool_)

        shape = self.landmarks.shape
        if len(shape) != 3 or shape[1:] != (NUM_LANDMARKS, NUM_COORDS):
            raise ValueError(
                f"landmarks must have shape (frames, {NUM_LANDMARKS}, {NUM_COORDS}), got {shape}"
            )
        if shape[0] == 0:
            raise ValueError("landmarks must have at least one frame")
        if self.mask.shape != shape[:2]:
            raise ValueError(f"mask must have shape {shape[:2]}, got {self.mask.shape}")
        if not np.isfinite(self.landmarks).all():
            raise ValueError("landmarks must not contain NaN or inf")
        if np.any(self.landmarks[~self.mask] != 0):
            raise ValueError("landmarks must be zero where mask is false")

        if not isinstance(self.label, str):
            raise TypeError(f"label must be a str, got {type(self.label).__name__}")
        if not self.label.strip():
            raise ValueError("label must not be empty")


def _check_array(name: str, array: object, dtype: type) -> None:
    if not isinstance(array, np.ndarray):
        raise TypeError(f"{name} must be a numpy array, got {type(array).__name__}")
    if array.dtype != dtype:
        raise TypeError(f"{name} must have dtype {np.dtype(dtype)}, got {array.dtype}")
