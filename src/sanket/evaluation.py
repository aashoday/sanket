"""Evaluate a saved SignGRU checkpoint on one split and write the results."""

import json
from collections.abc import Sequence
from dataclasses import asdict, dataclass
from pathlib import Path

import numpy as np
import torch
from torch import nn

from sanket.config import Config
from sanket.landmarks import LandmarkSample
from sanket.metrics import Metrics, classification_metrics
from sanket.registry import build_model
from sanket.training import TrainConfig, make_batches, saved_train_config

_CHECKPOINT_KEYS = ("model_state", "config", "train_config", "classes", "epoch", "val_accuracy")


@dataclass(frozen=True)
class Checkpoint:
    """A model read back from a file written by :func:`sanket.training.train`."""

    model: nn.Module
    classes: list[str]
    config: Config
    train_config: TrainConfig
    epoch: int
    val_accuracy: float


@dataclass(frozen=True)
class Evaluation:
    """Metrics of one split, and how many videos each class has in it."""

    metrics: Metrics
    support: np.ndarray


def load_checkpoint(path: Path) -> Checkpoint:
    """Read a checkpoint and rebuild its model, ready for scoring.

    Raises
    ------
    FileNotFoundError
        If the file does not exist.
    ValueError
        If the file lacks an entry, or its class list does not match its config.
    """
    saved = torch.load(path, map_location="cpu", weights_only=True)
    missing = [key for key in _CHECKPOINT_KEYS if key not in saved]
    if missing:
        raise ValueError(f"checkpoint {path} lacks {missing}")

    config = Config(**saved["config"])
    classes = list(saved["classes"])
    if len(classes) != config.num_classes:
        raise ValueError(
            f"checkpoint has {len(classes)} classes, its config says {config.num_classes}"
        )
    model = build_model(config.model, config.num_classes, config.hidden_size)
    model.load_state_dict(saved["model_state"])
    model.eval()
    return Checkpoint(
        model,
        classes,
        config,
        TrainConfig(**saved["train_config"]),
        int(saved["epoch"]),
        float(saved["val_accuracy"]),
    )


def evaluate(
    model: nn.Module,
    samples: Sequence[LandmarkSample],
    classes: Sequence[str],
    batch_size: int,
    device: torch.device,
) -> Evaluation:
    """Score every sample and compute the metrics. Padding does not change the result."""
    if not samples:
        raise ValueError("samples must not be empty")
    model = model.to(device).eval()
    scores = []
    targets = []
    with torch.no_grad():
        for batch in make_batches(samples, classes, batch_size):
            landmarks = torch.from_numpy(batch.landmarks).to(device)
            mask = torch.from_numpy(batch.mask).to(device)
            lengths = torch.from_numpy(batch.lengths)
            scores.append(model(landmarks, mask, lengths).cpu().numpy())
            targets.append(batch.targets)
    all_targets = np.concatenate(targets)
    return Evaluation(
        classification_metrics(np.concatenate(scores), all_targets),
        np.bincount(all_targets, minlength=len(classes)),
    )


def make_report(evaluation: Evaluation, checkpoint: Checkpoint, split: str) -> dict[str, object]:
    """Put the results and the checkpoint settings in one JSON-ready dictionary.

    A class with no videos in the split has ``None`` as its accuracy, because
    JSON has no NaN.
    """
    metrics = evaluation.metrics
    per_class = zip(checkpoint.classes, evaluation.support, metrics.per_class_accuracy, strict=True)
    return {
        "split": split,
        "videos": int(evaluation.support.sum()),
        "top1": metrics.top1,
        "top5": metrics.top5,
        "macro_f1": metrics.macro_f1,
        "per_class": [
            {
                "label": label,
                "videos": int(videos),
                "accuracy": None if np.isnan(accuracy) else float(accuracy),
            }
            for label, videos, accuracy in per_class
        ],
        "checkpoint": {
            "epoch": checkpoint.epoch,
            "val_accuracy": checkpoint.val_accuracy,
            "config": asdict(checkpoint.config),
            "train_config": saved_train_config(checkpoint.train_config),
        },
    }


def write_report(report: dict[str, object], path: Path) -> None:
    """Write the report as JSON. The folder is created if needed."""
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(report, indent=2, allow_nan=False) + "\n", encoding="utf-8")
