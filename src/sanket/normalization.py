"""Remove camera position and distance from landmark samples."""

import numpy as np

from sanket.landmarks import LEFT_SHOULDER, RIGHT_SHOULDER, LandmarkSample

# Shoulders closer than this (in input units) are treated as not measurable.
_MIN_SHOULDER_WIDTH = 1e-6


def normalize(sample: LandmarkSample) -> LandmarkSample:
    """Centre each frame on the shoulder midpoint and scale by shoulder width.

    Shoulder width is the x-y distance between the shoulders. A frame whose
    shoulders are not both detected, or are too close together to measure, cannot
    be normalised. All of its points are marked missing and set to zero.

    Parameters
    ----------
    sample : LandmarkSample
        The sample to normalise. It is not modified.

    Returns
    -------
    LandmarkSample
        A new sample with the same label and shape. Missing points stay zero.
    """
    points = sample.landmarks
    left = points[:, LEFT_SHOULDER]
    right = points[:, RIGHT_SHOULDER]

    centre = (left + right) / 2
    width = np.linalg.norm((left - right)[:, :2], axis=1)
    usable = (
        sample.mask[:, LEFT_SHOULDER]
        & sample.mask[:, RIGHT_SHOULDER]
        & (width > _MIN_SHOULDER_WIDTH)
    )

    safe_width = np.where(usable, width, 1.0)  # never divide by zero
    scaled = (points - centre[:, None, :]) / safe_width[:, None, None]

    mask = sample.mask & usable[:, None]
    scaled[~mask] = 0
    return LandmarkSample(scaled.astype(np.float32, copy=False), mask, sample.label)
