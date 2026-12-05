"""Remove camera position and distance from landmark samples."""

import numpy as np

from sanket.landmarks import LEFT_SHOULDER, RIGHT_SHOULDER, LandmarkSample

# Shoulders closer than this (in input units) cannot give a usable scale.
_MIN_SHOULDER_WIDTH = 1e-6


def normalize(sample: LandmarkSample) -> LandmarkSample:
    """Centre a video on its shoulders and scale it by shoulder width.

    One centre and one scale are used for the whole video, so movement of the
    body between frames is kept. They are the median shoulder midpoint (x, y)
    and the median shoulder width (x-y distance) over the frames where both
    shoulders are detected. A frame with a missing shoulder is still
    normalised with them.

    x and y are centred and then divided by the scale. z is only divided by the
    scale, because pose and hand depth have different origins. Missing points
    stay zero and the mask is unchanged.

    Parameters
    ----------
    sample : LandmarkSample
        The sample to normalise. It is not modified.

    Returns
    -------
    LandmarkSample
        A new sample with the same label, shape and mask.

    Raises
    ------
    ValueError
        If no frame has both shoulders detected, or the shoulder width is too
        small to use as a scale.
    """
    points = sample.landmarks
    both = sample.mask[:, LEFT_SHOULDER] & sample.mask[:, RIGHT_SHOULDER]
    if not both.any():
        raise ValueError("cannot normalise: no frame has both shoulders detected")

    left = points[both, LEFT_SHOULDER, :2]
    right = points[both, RIGHT_SHOULDER, :2]
    centre = np.median((left + right) / 2, axis=0)
    scale = np.median(np.linalg.norm(left - right, axis=1))
    if scale <= _MIN_SHOULDER_WIDTH:
        raise ValueError(f"cannot normalise: shoulder width {scale:g} is too small")

    shifted = points.copy()
    shifted[..., :2] -= centre
    scaled = shifted / scale
    scaled[~sample.mask] = 0
    return LandmarkSample(scaled.astype(np.float32, copy=False), sample.mask.copy(), sample.label)
