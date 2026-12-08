import numpy as np
import pytest
import torch
from helpers import assert_finite_array

from sanket.batching import collate
from sanket.config import Config
from sanket.landmarks import LandmarkSample
from sanket.model import SignGRU
from sanket.seeding import seed_everything


def _run(config: Config, samples: list[LandmarkSample]) -> torch.Tensor:
    """Seed, build the model from the config, collate and score the samples."""
    classes = [f"sign_{i}" for i in range(config.num_classes)]
    seed_everything(config.seed)
    model = SignGRU(config.num_classes, config.hidden_size).eval()
    batch = collate(samples, classes)
    with torch.no_grad():
        return model(
            torch.from_numpy(batch.landmarks),
            torch.from_numpy(batch.mask),
            torch.from_numpy(batch.lengths),
        )


def test_same_seed_and_config_give_identical_scores(batch: list[LandmarkSample]) -> None:
    config = Config(num_classes=4, seed=3, hidden_size=16)

    assert torch.equal(_run(config, batch), _run(config, batch))


def test_different_seed_gives_different_scores(batch: list[LandmarkSample]) -> None:
    first = _run(Config(num_classes=4, seed=1, hidden_size=16), batch)
    second = _run(Config(num_classes=4, seed=2, hidden_size=16), batch)

    assert not torch.equal(first, second)


@pytest.mark.integration
def test_synthetic_samples_through_collation_and_model(batch: list[LandmarkSample]) -> None:
    config = Config(num_classes=4, seed=0, hidden_size=16)

    scores = _run(config, batch)

    assert_finite_array(scores, (len(batch), config.num_classes), np.float32)
