import numpy as np

from sanket.inspection import detection_rates
from sanket.landmarks import LEFT_HAND, NUM_COORDS, NUM_LANDMARKS, POSE, LandmarkSample


def test_detection_rates_per_body_part() -> None:
    mask = np.zeros((4, NUM_LANDMARKS), dtype=np.bool_)
    mask[:, POSE] = True
    mask[0, LEFT_HAND] = True
    landmarks = np.zeros((4, NUM_LANDMARKS, NUM_COORDS), dtype=np.float32)

    rates = detection_rates(LandmarkSample(landmarks, mask, "loud"))

    assert rates == {"pose": 1.0, "left_hand": 0.25, "right_hand": 0.0}
