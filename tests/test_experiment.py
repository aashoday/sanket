import math
from pathlib import Path

import numpy as np
import pytest
from helpers import make_sample

from sanket.evaluation import load_checkpoint
from sanket.experiment import ExperimentProtocol, mean_and_std, run_seed
from sanket.landmarks import LandmarkSample

CLASSES = [f"sign_{i}" for i in range(4)]
PROTOCOL = ExperimentProtocol(
    epochs=2, batch_size=4, learning_rate=1e-2, hidden_size=16, seeds=(0, 1)
)


def test_mean_and_std_of_three_values() -> None:
    # mean 0.9, squared distances 0.01 + 0 + 0.01 = 0.02, so std = sqrt(0.02 / 2) = 0.1
    mean, std = mean_and_std([0.8, 0.9, 1.0])

    assert mean == pytest.approx(0.9)
    assert std == pytest.approx(0.1)


def test_std_divides_by_n_minus_one() -> None:
    # mean 2.5, squared distances 2.25 + 0.25 + 0.25 + 2.25 = 5, so std = sqrt(5 / 3)
    mean, std = mean_and_std([1.0, 2.0, 3.0, 4.0])

    assert mean == pytest.approx(2.5)
    assert std == pytest.approx(math.sqrt(5 / 3))


def test_one_value_has_no_std() -> None:
    mean, std = mean_and_std([0.7])

    assert mean == pytest.approx(0.7)
    assert std is None


def test_empty_values_raise() -> None:
    with pytest.raises(ValueError, match="empty"):
        mean_and_std([])


def _samples(rng: np.random.Generator, per_class: int) -> list[LandmarkSample]:
    return [make_sample(rng, frames=6, label=label) for label in CLASSES for _ in range(per_class)]


@pytest.mark.parametrize("seeds", [(), (1, 1)])
def test_seeds_must_be_distinct_and_not_empty(seeds: tuple[int, ...]) -> None:
    with pytest.raises(ValueError, match="seeds"):
        ExperimentProtocol(seeds=seeds)


def test_run_seed_saves_checkpoint_and_scores_val(tmp_path: Path, rng: np.random.Generator) -> None:
    result = run_seed("gru", 3, PROTOCOL, _samples(rng, 2), _samples(rng, 1), CLASSES, tmp_path)

    checkpoint = tmp_path / "gru" / "seed3.pt"
    assert checkpoint.is_file()
    saved = load_checkpoint(checkpoint)
    assert saved.config.seed == 3
    assert result.seed == 3
    assert 1 <= result.best_epoch <= PROTOCOL.epochs
    assert result.top1 == pytest.approx(saved.val_accuracy)
    for value in (result.top1, result.top5, result.macro_f1):
        assert 0.0 <= value <= 1.0
    assert result.seconds_per_epoch > 0


def test_same_seed_gives_same_result(tmp_path: Path, rng: np.random.Generator) -> None:
    train_samples, val_samples = _samples(rng, 2), _samples(rng, 1)

    first = run_seed("gru", 0, PROTOCOL, train_samples, val_samples, CLASSES, tmp_path / "a")
    second = run_seed("gru", 0, PROTOCOL, train_samples, val_samples, CLASSES, tmp_path / "b")

    assert (first.best_epoch, first.top1, first.macro_f1) == (
        second.best_epoch,
        second.top1,
        second.macro_f1,
    )
