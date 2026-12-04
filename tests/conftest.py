import numpy as np
import pytest
from helpers import make_batch, make_sample

from sanket.landmarks import LandmarkSample

SEED = 0


@pytest.fixture
def rng() -> np.random.Generator:
    return np.random.default_rng(SEED)


@pytest.fixture
def sample(rng: np.random.Generator) -> LandmarkSample:
    return make_sample(rng)


@pytest.fixture
def batch(rng: np.random.Generator) -> list[LandmarkSample]:
    return make_batch(rng)
