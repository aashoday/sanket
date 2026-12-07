"""Checks on extracted landmark samples."""

from sanket.landmarks import LEFT_HAND, POSE, RIGHT_HAND, LandmarkSample

_REGIONS = {"pose": POSE, "left_hand": LEFT_HAND, "right_hand": RIGHT_HAND}


def detection_rates(sample: LandmarkSample) -> dict[str, float]:
    """Share of frames in which each body part was detected (0.0 to 1.0).

    A part counts as detected in a frame when any of its points is marked in the mask.
    """
    return {
        name: float(sample.mask[:, region].any(axis=1).mean()) for name, region in _REGIONS.items()
    }
