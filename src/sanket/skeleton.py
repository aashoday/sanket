"""Which of the 75 landmarks are connected, for graph models.

The pose and hand connections are copied from MediaPipe, so MediaPipe (an optional
dependency) is not needed to import this module:

- Pose: https://github.com/google-ai-edge/mediapipe/blob/master/mediapipe/python/solutions/pose_connections.py
- Hand: https://github.com/google-ai-edge/mediapipe/blob/master/mediapipe/python/solutions/hands_connections.py
"""

import numpy as np

from sanket.landmarks import LEFT_HAND, NUM_LANDMARKS, RIGHT_HAND

# MediaPipe Pose connections, numbered 0 to 32.
POSE_EDGES = [
    (0, 1), (1, 2), (2, 3), (3, 7), (0, 4), (4, 5), (5, 6), (6, 8),
    (9, 10), (11, 12), (11, 13), (13, 15), (15, 17), (15, 19), (15, 21),
    (17, 19), (12, 14), (14, 16), (16, 18), (16, 20), (16, 22), (18, 20),
    (11, 23), (12, 24), (23, 24), (23, 25), (24, 26), (25, 27), (26, 28),
    (27, 29), (28, 30), (29, 31), (30, 32), (27, 31), (28, 32),
]  # fmt: skip

# MediaPipe Hand connections, numbered 0 to 20 within one hand. Point 0 is the wrist.
HAND_EDGES = [
    (0, 1), (1, 2), (2, 3), (3, 4),        # thumb
    (0, 5), (5, 6), (6, 7), (7, 8),        # index finger
    (5, 9), (9, 10), (10, 11), (11, 12),   # middle finger
    (9, 13), (13, 14), (14, 15), (15, 16), # ring finger
    (13, 17), (0, 17), (17, 18), (18, 19), (19, 20),  # little finger
]  # fmt: skip

# Pose wrists (MediaPipe Pose numbering) and the hand wrist they join.
LEFT_WRIST = 15
RIGHT_WRIST = 16
HAND_WRIST = 0


def _shift(edges: list[tuple[int, int]], offset: int) -> list[tuple[int, int]]:
    return [(a + offset, b + offset) for a, b in edges]


EDGES: list[tuple[int, int]] = [
    *POSE_EDGES,
    *_shift(HAND_EDGES, LEFT_HAND.start),
    *_shift(HAND_EDGES, RIGHT_HAND.start),
    (LEFT_WRIST, LEFT_HAND.start + HAND_WRIST),
    (RIGHT_WRIST, RIGHT_HAND.start + HAND_WRIST),
]
"""Index pairs over the 75 landmarks: 33 pose, 21 left hand, 21 right hand."""


def adjacency_matrix() -> np.ndarray:
    """Return the symmetric ``(75, 75)`` ``float32`` adjacency matrix with self-loops.

    Entry ``[i, j]`` is 1 where ``i`` and ``j`` are joined by an edge or ``i == j``,
    and 0 elsewhere.
    """
    matrix = np.eye(NUM_LANDMARKS, dtype=np.float32)
    for a, b in EDGES:
        matrix[a, b] = matrix[b, a] = 1
    return matrix
