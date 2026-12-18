"""Train a SignGRU and keep the checkpoint with the best validation accuracy."""

from collections.abc import Callable, Iterator, Sequence
from dataclasses import asdict, dataclass
from pathlib import Path

import numpy as np
import torch
from torch import nn

from sanket.batching import Batch, collate
from sanket.config import Config
from sanket.frame_rate import augment_frame_rate
from sanket.landmarks import LandmarkSample
from sanket.registry import build_model
from sanket.seeding import seed_everything


@dataclass(frozen=True)
class TrainConfig:
    """Settings of the training loop.

    Parameters
    ----------
    epochs : int
        Number of passes over the training samples. Must be positive.
    batch_size : int
        Samples per step. Must be positive.
    learning_rate : float
        Step size of the Adam optimiser. Must be positive.
    max_frame_step : int
        Frame-rate augmentation. With 1 (the default) it is off. Above 1, each
        training sample of each epoch is shown at a random step from 1 to this
        value, with frames chosen at random (see
        :func:`sanket.frame_rate.augment_frame_rate`). Validation is not changed.
    """

    epochs: int = 50
    batch_size: int = 16
    learning_rate: float = 1e-3
    max_frame_step: int = 1

    def __post_init__(self) -> None:
        for name in ("epochs", "batch_size", "max_frame_step"):
            value = getattr(self, name)
            if isinstance(value, bool) or not isinstance(value, int):
                raise TypeError(f"{name} must be an int, got {type(value).__name__}")
            if value < 1:
                raise ValueError(f"{name} must be at least 1, got {value}")
        rate = self.learning_rate
        if isinstance(rate, bool) or not isinstance(rate, int | float):
            raise TypeError(f"learning_rate must be a number, got {type(rate).__name__}")
        if not rate > 0:
            raise ValueError(f"learning_rate must be positive, got {rate}")


@dataclass(frozen=True)
class EpochResult:
    """Numbers of one epoch. ``epoch`` starts at 1."""

    epoch: int
    loss: float
    val_accuracy: float


@dataclass(frozen=True)
class TrainResult:
    """All epochs, and the epoch whose weights are in the checkpoint."""

    history: list[EpochResult]
    best_epoch: int
    best_val_accuracy: float


def make_batches(
    samples: Sequence[LandmarkSample],
    classes: Sequence[str],
    batch_size: int,
    rng: np.random.Generator | None = None,
) -> Iterator[Batch]:
    """Yield every sample once. Without ``rng`` the order is the input order."""
    order = np.arange(len(samples)) if rng is None else rng.permutation(len(samples))
    for start in range(0, len(order), batch_size):
        chosen = [samples[index] for index in order[start : start + batch_size]]
        yield collate(chosen, classes)


def evaluate_accuracy(
    model: nn.Module,
    samples: Sequence[LandmarkSample],
    classes: Sequence[str],
    batch_size: int,
    device: torch.device,
) -> float:
    """Share of samples for which the top-scoring class is the right one."""
    if not samples:
        raise ValueError("samples must not be empty")
    model.eval()
    correct = 0
    with torch.no_grad():
        for batch in make_batches(samples, classes, batch_size):
            landmarks, mask, lengths, targets = _to_tensors(batch, device)
            predicted = model(landmarks, mask, lengths).argmax(dim=1)
            correct += int((predicted == targets).sum())
    return correct / len(samples)


def train(
    config: Config,
    train_config: TrainConfig,
    train_samples: Sequence[LandmarkSample],
    val_samples: Sequence[LandmarkSample],
    classes: Sequence[str],
    checkpoint: Path,
    device: torch.device | None = None,
    log: Callable[[EpochResult], None] | None = None,
) -> TrainResult:
    """Train for a fixed number of epochs and save the best-validation weights.

    The model is built here, after seeding, so the same ``config`` gives the
    same run. The checkpoint is written whenever the validation accuracy
    improves. The first epoch with the best accuracy wins ties. The test split
    is never used here.

    Parameters
    ----------
    config : Config
        Model size, number of classes and seed.
    train_config : TrainConfig
        Epochs, batch size and learning rate.
    train_samples, val_samples : sequence of LandmarkSample
        Normalised samples. Neither may be empty.
    classes : sequence of str
        Class labels. Their number must equal ``config.num_classes``.
    checkpoint : Path
        File to write. Its folder is created if needed.
    device : torch.device, optional
        Device for training. The default is the CPU.
    log : callable, optional
        Called with the result of each epoch.

    Returns
    -------
    TrainResult
        The history and the best epoch.
    """
    if not train_samples:
        raise ValueError("train_samples must not be empty")
    if not val_samples:
        raise ValueError("val_samples must not be empty")
    if len(classes) != config.num_classes:
        raise ValueError(
            f"classes has {len(classes)} entries, config.num_classes is {config.num_classes}"
        )
    device = device or torch.device("cpu")

    seed_everything(config.seed)
    model = build_model(config.model, config.num_classes, config.hidden_size).to(device)
    optimizer = torch.optim.Adam(model.parameters(), lr=train_config.learning_rate)
    loss_function = nn.CrossEntropyLoss()
    rng = np.random.default_rng(config.seed)
    # A separate generator, so runs without augmentation stay exactly as before.
    augment_rng = np.random.default_rng([config.seed, 1])

    history = []
    best_epoch = 0
    best_accuracy = -1.0
    for epoch in range(1, train_config.epochs + 1):
        model.train()
        total = 0.0
        epoch_samples = train_samples
        if train_config.max_frame_step > 1:
            epoch_samples = [
                augment_frame_rate(sample, augment_rng, train_config.max_frame_step)
                for sample in train_samples
            ]
        for batch in make_batches(epoch_samples, classes, train_config.batch_size, rng):
            landmarks, mask, lengths, targets = _to_tensors(batch, device)
            optimizer.zero_grad()
            loss = loss_function(model(landmarks, mask, lengths), targets)
            loss.backward()
            optimizer.step()
            total += loss.item() * len(targets)

        accuracy = evaluate_accuracy(model, val_samples, classes, train_config.batch_size, device)
        result = EpochResult(epoch, total / len(train_samples), accuracy)
        history.append(result)
        if accuracy > best_accuracy:
            best_epoch, best_accuracy = epoch, accuracy
            _save_checkpoint(
                checkpoint, model, config, train_config, classes, best_epoch, best_accuracy
            )
        if log is not None:
            log(result)
    return TrainResult(history, best_epoch, best_accuracy)


def _to_tensors(
    batch: Batch, device: torch.device
) -> tuple[torch.Tensor, torch.Tensor, torch.Tensor, torch.Tensor]:
    return (
        torch.from_numpy(batch.landmarks).to(device),
        torch.from_numpy(batch.mask).to(device),
        torch.from_numpy(batch.lengths),
        torch.from_numpy(batch.targets).to(device),
    )


def saved_train_config(train_config: TrainConfig) -> dict[str, object]:
    """The training settings as written to checkpoints and reports.

    ``max_frame_step`` is left out when augmentation is off, so plain checkpoints and
    reports stay the same as before it was added, and older code can still read them.
    """
    saved = asdict(train_config)
    if train_config.max_frame_step == 1:
        del saved["max_frame_step"]
    return saved


def _save_checkpoint(
    path: Path,
    model: nn.Module,
    config: Config,
    train_config: TrainConfig,
    classes: Sequence[str],
    epoch: int,
    val_accuracy: float,
) -> None:
    """Write the checkpoint. A stopped run never leaves a partial file."""
    path.parent.mkdir(parents=True, exist_ok=True)
    partial = path.with_name(f"{path.name}.partial")
    torch.save(
        {
            "model_state": {name: value.cpu() for name, value in model.state_dict().items()},
            "config": asdict(config),
            "train_config": saved_train_config(train_config),
            "classes": list(classes),
            "epoch": epoch,
            "val_accuracy": val_accuracy,
        },
        partial,
    )
    partial.replace(path)
