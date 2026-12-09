import numpy as np

from sanket.landmarks import LEFT_HAND, NUM_LANDMARKS, RIGHT_HAND
from sanket.skeleton import EDGES, adjacency_matrix

# 35 pose + 21 per hand + 2 wrist links.
NUM_EDGES = 35 + 2 * 21 + 2


def test_number_of_edges() -> None:
    assert len(EDGES) == NUM_EDGES


def test_indexes_in_range() -> None:
    assert all(0 <= i < NUM_LANDMARKS for edge in EDGES for i in edge)


def test_no_self_edges() -> None:
    assert all(a != b for a, b in EDGES)


def test_no_duplicate_edges() -> None:
    # (a, b) and (b, a) are the same edge.
    assert len({frozenset(edge) for edge in EDGES}) == len(EDGES)


def test_wrists_join_the_hand_on_the_same_side() -> None:
    assert (15, LEFT_HAND.start) in EDGES
    assert (16, RIGHT_HAND.start) in EDGES


def test_every_landmark_is_connected() -> None:
    assert {i for edge in EDGES for i in edge} == set(range(NUM_LANDMARKS))


def test_adjacency_matrix() -> None:
    matrix = adjacency_matrix()

    assert matrix.shape == (NUM_LANDMARKS, NUM_LANDMARKS)
    assert matrix.dtype == np.float32
    np.testing.assert_array_equal(matrix, matrix.T)
    np.testing.assert_array_equal(np.diag(matrix), 1)
    # Each edge sets two entries, plus one self-loop per landmark.
    assert matrix.sum() == 2 * NUM_EDGES + NUM_LANDMARKS
    assert matrix[RIGHT_HAND.start, RIGHT_HAND.start + 1] == 1
