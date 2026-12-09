"""Seed every random number generator the project uses."""

import random

import numpy as np
import torch


def seed_everything(seed: int) -> None:
    """Seed Python, NumPy and PyTorch so that a run can be repeated.

    Call this before building the model, because the initial weights are drawn
    from the PyTorch generator.

    Parameters
    ----------
    seed : int
        Seed shared by all three generators.
    """
    random.seed(seed)
    np.random.seed(seed)  # noqa: NPY002 # seed legacy global RNG for third-party libraries
    torch.manual_seed(seed)
