"""Train SignGRU on INCLUDE-50 landmarks and keep the best validation checkpoint.

Usage:
    uv run python scripts/train_include50.py [--model NAME] [--epochs N] [--device cpu|mps]

Only the train and val splits are read. The test split is never loaded here.
"""

import argparse
import sys
from pathlib import Path

import torch

from sanket.config import Config
from sanket.dataset import load_split
from sanket.include50 import class_list, load_manifest
from sanket.training import EpochResult, TrainConfig, train


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=Path("data/include50"))
    parser.add_argument("--checkpoint", type=Path, help="default: <data>/checkpoints/best.pt")
    parser.add_argument("--epochs", type=int, default=TrainConfig.epochs)
    parser.add_argument("--batch-size", type=int, default=TrainConfig.batch_size)
    parser.add_argument("--learning-rate", type=float, default=TrainConfig.learning_rate)
    parser.add_argument("--hidden-size", type=int, default=Config.hidden_size)
    parser.add_argument("--model", default=Config.model, help="model name (default: gru)")
    parser.add_argument("--seed", type=int, default=Config.seed)
    parser.add_argument("--device", choices=("cpu", "mps"), default="cpu")
    args = parser.parse_args()

    videos = load_manifest()
    classes = class_list(videos)
    train_samples, skipped = load_split(args.data, videos, "train")
    val_samples, _ = load_split(args.data, videos, "val")
    print(
        f"train {len(train_samples)} (skipped {len(skipped)}), "
        f"val {len(val_samples)}, classes {len(classes)}"
    )
    for path in skipped:
        print(f"skipped: {path}")

    config = Config(
        num_classes=len(classes), seed=args.seed, hidden_size=args.hidden_size, model=args.model
    )
    train_config = TrainConfig(args.epochs, args.batch_size, args.learning_rate)
    checkpoint = args.checkpoint or args.data / "checkpoints" / "best.pt"

    def show(result: EpochResult) -> None:
        print(
            f"epoch {result.epoch}/{train_config.epochs} "
            f"loss {result.loss:.4f} val {result.val_accuracy:.3f}",
            flush=True,
        )

    result = train(
        config,
        train_config,
        train_samples,
        val_samples,
        classes,
        checkpoint,
        torch.device(args.device),
        show,
    )
    print(f"best epoch {result.best_epoch}, val accuracy {result.best_val_accuracy:.3f}")
    print(f"checkpoint: {checkpoint}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
