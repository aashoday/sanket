"""Run one model over several seeds with one protocol and summarise the results."""

import hashlib
import time
from collections.abc import Callable, Sequence
from dataclasses import asdict, dataclass
from pathlib import Path

import numpy as np
import torch

from sanket.config import Config
from sanket.dataset import load_split
from sanket.evaluation import evaluate, load_checkpoint
from sanket.include50 import MANIFEST, class_list, load_manifest
from sanket.landmarks import LandmarkSample
from sanket.registry import build_model, check_model_name
from sanket.training import TrainConfig, train

# The shared v0.3.0 budget, chosen from two long GRU runs on the full manifest (issue #85).
# Do not change it during v0.3.0 without a team decision.
EPOCHS = 200
BATCH_SIZE = 16
# The two candidate learning rates for every model. Each model runs with one of them.
LEARNING_RATES = (1e-3, 3e-4)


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

    The defaults are the shared v0.3.0 budget: ``EPOCHS``, ``BATCH_SIZE`` and the
    first of ``LEARNING_RATES``. ``max_frame_step`` above 1 turns on frame-rate
    augmentation (see :class:`sanket.training.TrainConfig`).
    """

    epochs: int = EPOCHS
    batch_size: int = BATCH_SIZE
    learning_rate: float = LEARNING_RATES[0]
    hidden_size: int = Config.hidden_size
    seeds: tuple[int, ...] = (0, 1, 2)
    max_frame_step: int = 1

    def __post_init__(self) -> None:
        if not self.seeds:
            raise ValueError("seeds must not be empty")
        if len(set(self.seeds)) != len(self.seeds):
            raise ValueError(f"seeds must be distinct, got {self.seeds}")

    @property
    def train_config(self) -> TrainConfig:
        """The settings of the training loop."""
        return TrainConfig(self.epochs, self.batch_size, self.learning_rate, self.max_frame_step)


def run_name(model: str, protocol: ExperimentProtocol) -> str:
    """Folder and file name of a run: the model, plus the augmentation if it is on."""
    if protocol.max_frame_step == 1:
        return model
    return f"{model}-frame-step{protocol.max_frame_step}"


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
    """Train one seed, save ``<checkpoint_root>/<run name>/seed<seed>.pt``, score it on val.

    The run name is :func:`run_name`: the model, plus the augmentation if it is on.

    The score is that of the saved best-validation checkpoint, not of the last epoch.
    The test split is not an input here, so it cannot be used.
    """
    device = device or torch.device("cpu")
    checkpoint = checkpoint_root / run_name(model, protocol) / f"seed{seed}.pt"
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


_SUMMARISED = ("top1", "top5", "macro_f1", "seconds_per_epoch")


def sha256_file(path: Path) -> str:
    """SHA-256 of a file, as hex."""
    return hashlib.sha256(path.read_bytes()).hexdigest()


def summarize(
    model: str,
    protocol: ExperimentProtocol,
    manifest_sha256: str,
    num_classes: int,
    parameters: int,
    results: Sequence[SeedResult],
) -> dict[str, object]:
    """Put the per-seed results, mean and sample std in one JSON-ready dictionary.

    The std is ``None`` (JSON ``null``) when there is only one seed.
    """
    saved_protocol = asdict(protocol)
    if protocol.max_frame_step == 1:
        # Left out when off, so plain summaries match the earlier ones in comparisons.
        del saved_protocol["max_frame_step"]
    stats = {
        name: mean_and_std([getattr(result, name) for result in results]) for name in _SUMMARISED
    }
    return {
        "model": model,
        "parameters": parameters,
        "protocol": saved_protocol,
        "manifest_sha256": manifest_sha256,
        "classes": num_classes,
        "seeds": [asdict(result) for result in results],
        "mean": {name: stats[name][0] for name in _SUMMARISED},
        "std": {name: stats[name][1] for name in _SUMMARISED},
    }


def run_experiment(
    model: str,
    protocol: ExperimentProtocol,
    manifest: Path = MANIFEST,
    data_root: Path = Path("data/include50"),
    device: torch.device | None = None,
    log: Callable[[SeedResult], None] | None = None,
) -> dict[str, object]:
    """Run every seed of the protocol and return the summary. Only train and val are loaded."""
    check_model_name(model)
    manifest_sha256 = sha256_file(manifest)
    videos = load_manifest(manifest)
    classes = class_list(videos)
    train_samples, _ = load_split(data_root, videos, "train")
    val_samples, _ = load_split(data_root, videos, "val")

    results = []
    for seed in protocol.seeds:
        result = run_seed(
            model,
            seed,
            protocol,
            train_samples,
            val_samples,
            classes,
            data_root / "checkpoints",
            device,
        )
        if log is not None:
            log(result)
        results.append(result)

    parameters = sum(
        p.numel() for p in build_model(model, len(classes), protocol.hidden_size).parameters()
    )
    return summarize(model, protocol, manifest_sha256, len(classes), parameters, results)
