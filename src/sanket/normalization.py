"""Remove camera position and distance from landmark samples."""

from collections.abc import Sequence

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


def normalization_golden(
    samples: Sequence[LandmarkSample], max_frames: int, decimals: int = 6
) -> dict[str, object]:
    """Raw inputs and expected :func:`normalize` outputs, for tests of the web code.

    Each sample is cut to its first ``max_frames`` frames and its raw coordinates
    are rounded to ``decimals`` decimals, to keep the file small. The expected
    output is :func:`normalize` of exactly this cut and rounded input, so the
    centre and scale come from these frames only and the pair stays exact.

    Parameters
    ----------
    samples : sequence of LandmarkSample
        Raw (not normalised) samples.
    max_frames : int
        Number of frames to keep from the start of each sample.
    decimals : int
        Number of decimals of the raw and the expected coordinates.

    Returns
    -------
    dict
        ``decimals`` and ``vectors``, one per sample, each with ``label``,
        ``frames``, ``landmarks`` (raw), ``mask`` (0/1) and ``expected``.

    Raises
    ------
    ValueError
        If ``max_frames`` is less than 1, or a cut sample cannot be normalised.
    """
    if max_frames < 1:
        raise ValueError(f"max_frames must be 1 or more, got {max_frames}")
    vectors = []
    for sample in samples:
        raw = np.round(sample.landmarks[:max_frames].astype(np.float64), decimals)
        mask = sample.mask[:max_frames].copy()
        expected = normalize(LandmarkSample(raw.astype(np.float32), mask, sample.label))
        vectors.append(
            {
                "label": sample.label,
                "frames": len(raw),
                "landmarks": raw.tolist(),
                "mask": mask.astype(np.int8).tolist(),
                "expected": np.round(expected.landmarks.astype(np.float64), decimals).tolist(),
            }
        )
    return {"decimals": decimals, "vectors": vectors}
