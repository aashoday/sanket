import random

import numpy as np
import torch

from sanket.seeding import seed_everything


def _draw() -> tuple[float, float, float]:
    # tests global RNG seeding, not crypto
    return random.random(), float(np.random.random()), float(torch.rand(1))  # noqa: S311, NPY002


def test_same_seed_repeats_all_generators() -> None:
    seed_everything(7)
    first = _draw()
    seed_everything(7)
    second = _draw()

    assert first == second


def test_different_seeds_differ() -> None:
    seed_everything(1)
    first = _draw()
    seed_everything(2)
    second = _draw()

    assert first != second
