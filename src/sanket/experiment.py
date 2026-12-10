"""Run one model over several seeds with one protocol and summarise the results."""

from collections.abc import Sequence

import numpy as np


def mean_and_std(values: Sequence[float]) -> tuple[float, float | None]:
    """Return the mean and the sample standard deviation (``ddof=1``) of ``values``.

    The standard deviation divides by ``n - 1``, because the seeds are a sample.
    With a single value it is undefined, so it is ``None``.

    Raises
    ------
    ValueError
        If ``values`` is empty.
    """
    if len(values) == 0:
        raise ValueError("values must not be empty")
    array = np.asarray(values, dtype=np.float64)
    std = float(array.std(ddof=1)) if len(array) > 1 else None
    return float(array.mean()), std
