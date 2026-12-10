"""Run one model over several seeds with one protocol and summarise the results."""

import time
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import torch

from sanket.config import Config
from sanket.evaluation import evaluate, load_checkpoint
from sanket.landmarks import LandmarkSample
from sanket.training import TrainConfig, train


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


@dataclass(frozen=True)
class ExperimentProtocol:
    """Everything that must be the same for every model that is compared.

    The defaults are the v0.2.0 values.
    """

    epochs: int = TrainConfig.epochs
    batch_size: int = TrainConfig.batch_size
    learning_rate: float = TrainConfig.learning_rate
    hidden_size: int = Config.hidden_size
    seeds: tuple[int, ...] = (0, 1, 2)

    def __post_init__(self) -> None:
        if not self.seeds:
            raise ValueError("seeds must not be empty")
        if len(set(self.seeds)) != len(self.seeds):
            raise ValueError(f"seeds must be distinct, got {self.seeds}")

    @property
    def train_config(self) -> TrainConfig:
        """The settings of the training loop."""
        return TrainConfig(self.epochs, self.batch_size, self.learning_rate)


@dataclass(frozen=True)
class SeedResult:
    """Validation numbers of the best checkpoint of one seed."""

    seed: int
    best_epoch: int
    top1: float
    top5: float
    macro_f1: float
    seconds_per_epoch: float


def run_seed(
    model: str,
    seed: int,
    protocol: ExperimentProtocol,
    train_samples: Sequence[LandmarkSample],
    val_samples: Sequence[LandmarkSample],
    classes: Sequence[str],
    checkpoint_root: Path,
    device: torch.device | None = None,
) -> SeedResult:
    """Train one seed, save ``<checkpoint_root>/<model>/seed<seed>.pt`` and score it on val.

    The score is that of the saved best-validation checkpoint, not of the last epoch.
    The test split is not an input here, so it cannot be used.
    """
    device = device or torch.device("cpu")
    checkpoint = checkpoint_root / model / f"seed{seed}.pt"
    config = Config(
        num_classes=len(classes), seed=seed, hidden_size=protocol.hidden_size, model=model
    )

    started = time.perf_counter()
    trained = train(
        config,
        protocol.train_config,
        train_samples,
        val_samples,
        classes,
        checkpoint,
        device,
    )
    seconds = time.perf_counter() - started

    saved = load_checkpoint(checkpoint)
    metrics = evaluate(saved.model, val_samples, classes, protocol.batch_size, device).metrics
    return SeedResult(
        seed=seed,
        best_epoch=trained.best_epoch,
        top1=float(metrics.top1),
        top5=float(metrics.top5),
        macro_f1=float(metrics.macro_f1),
        seconds_per_epoch=seconds / len(trained.history),
    )
