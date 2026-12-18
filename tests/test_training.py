from dataclasses import asdict
from pathlib import Path

import numpy as np
import pytest
import torch
from helpers import make_sample

from sanket.config import Config
from sanket.landmarks import LandmarkSample
from sanket.model import SignGRU
from sanket.training import TrainConfig, evaluate_accuracy, make_batches, train

CLASSES = [f"sign_{i}" for i in range(3)]


@pytest.mark.parametrize(
    ("kwargs", "error"),
    [
        ({"epochs": 0}, ValueError),
        ({"batch_size": 0}, ValueError),
        ({"learning_rate": 0.0}, ValueError),
        ({"learning_rate": -0.1}, ValueError),
        ({"epochs": 1.5}, TypeError),
        ({"epochs": True}, TypeError),
        ({"learning_rate": "fast"}, TypeError),
        ({"max_frame_step": 0}, ValueError),
        ({"max_frame_step": 2.5}, TypeError),
    ],
)
def test_train_config_rejects_bad_values(kwargs: dict[str, object], error: type[Exception]) -> None:
    with pytest.raises(error):
        TrainConfig(**kwargs)


def test_make_batches_covers_every_sample_once(batch: list[LandmarkSample]) -> None:
    in_order = list(make_batches(batch, CLASSES, 2))
    shuffled = list(make_batches(batch, CLASSES, 2, np.random.default_rng(0)))

    assert [len(item.targets) for item in in_order] == [2, 1]
    assert np.concatenate([item.targets for item in in_order]).tolist() == [0, 1, 2]
    assert sorted(np.concatenate([item.targets for item in shuffled]).tolist()) == [0, 1, 2]


def test_make_batches_shuffle_depends_on_the_generator(batch: list[LandmarkSample]) -> None:
    first = list(make_batches(batch, CLASSES, 3, np.random.default_rng(1)))
    second = list(make_batches(batch, CLASSES, 3, np.random.default_rng(1)))

    assert np.array_equal(first[0].targets, second[0].targets)


def test_train_rejects_empty_sets_and_wrong_class_count(
    tmp_path: Path, batch: list[LandmarkSample]
) -> None:
    config = Config(num_classes=3, hidden_size=8)
    train_config = TrainConfig(epochs=1)
    checkpoint = tmp_path / "best.pt"

    with pytest.raises(ValueError, match="train_samples"):
        train(config, train_config, [], batch, CLASSES, checkpoint)
    with pytest.raises(ValueError, match="val_samples"):
        train(config, train_config, batch, [], CLASSES, checkpoint)
    with pytest.raises(ValueError, match="num_classes"):
        train(Config(num_classes=4), train_config, batch, batch, CLASSES, checkpoint)


def test_model_overfits_a_tiny_set_and_saves_the_best_checkpoint(
    tmp_path: Path, batch: list[LandmarkSample]
) -> None:
    config = Config(num_classes=3, seed=0, hidden_size=16)
    train_config = TrainConfig(epochs=100, batch_size=3, learning_rate=1e-2)
    checkpoint = tmp_path / "best.pt"

    result = train(config, train_config, batch, batch, CLASSES, checkpoint)

    assert result.best_val_accuracy == 1.0
    assert result.history[-1].loss < result.history[0].loss

    saved = torch.load(checkpoint, weights_only=True)
    assert saved["classes"] == CLASSES
    assert saved["config"] == asdict(config)
    # Augmentation is off, so the format is the one from before max_frame_step.
    assert saved["train_config"] == {"epochs": 100, "batch_size": 3, "learning_rate": 1e-2}
    assert saved["epoch"] == result.best_epoch
    model = SignGRU(saved["config"]["num_classes"], saved["config"]["hidden_size"])
    model.load_state_dict(saved["model_state"])
    accuracy = evaluate_accuracy(model, batch, CLASSES, 3, torch.device("cpu"))
    assert accuracy == saved["val_accuracy"]


def test_same_seed_gives_the_same_training_run(tmp_path: Path, batch: list[LandmarkSample]) -> None:
    config = Config(num_classes=3, seed=5, hidden_size=8)
    train_config = TrainConfig(epochs=3, batch_size=2, learning_rate=1e-2)

    first = train(config, train_config, batch, batch, CLASSES, tmp_path / "a.pt")
    second = train(config, train_config, batch, batch, CLASSES, tmp_path / "b.pt")

    assert [item.loss for item in first.history] == pytest.approx(
        [item.loss for item in second.history]
    )


def test_frame_rate_augmentation_changes_training_and_repeats_with_the_seed(
    tmp_path: Path, rng: np.random.Generator
) -> None:
    samples = [make_sample(rng, frames=12, label=label) for label in CLASSES]
    config = Config(num_classes=3, seed=2, hidden_size=8)
    plain = TrainConfig(epochs=3, batch_size=2, learning_rate=1e-2)
    augmented = TrainConfig(epochs=3, batch_size=2, learning_rate=1e-2, max_frame_step=6)

    without = train(config, plain, samples, samples, CLASSES, tmp_path / "a.pt")
    first = train(config, augmented, samples, samples, CLASSES, tmp_path / "b.pt")
    second = train(config, augmented, samples, samples, CLASSES, tmp_path / "c.pt")

    losses = [item.loss for item in first.history]
    assert losses == pytest.approx([item.loss for item in second.history])
    assert losses != pytest.approx([item.loss for item in without.history])
    saved = torch.load(tmp_path / "b.pt", weights_only=True)
    assert saved["train_config"]["max_frame_step"] == 6
    plain_saved = torch.load(tmp_path / "a.pt", weights_only=True)
    assert "max_frame_step" not in plain_saved["train_config"]  # readable by older code
