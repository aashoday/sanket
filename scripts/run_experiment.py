"""Train one model over several seeds with one protocol and write a summary JSON.

Usage:
    uv run python scripts/run_experiment.py --model gru [--seeds 0 1 2] [--max-frame-step 6]
        [--output FILE]

Only the train and val splits are read. The test split is never loaded here.
"""

import argparse
import json
import sys
from pathlib import Path

import torch

from sanket.experiment import (
    LEARNING_RATES,
    ExperimentProtocol,
    SeedResult,
    run_experiment,
    run_name,
)
from sanket.include50 import MANIFEST


def main() -> int:
    defaults = ExperimentProtocol()
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", required=True, help="registered model name, e.g. gru")
    parser.add_argument("--manifest", type=Path, default=MANIFEST)
    parser.add_argument("--data", type=Path, default=Path("data/include50"))
    parser.add_argument("--seeds", type=int, nargs="+", default=list(defaults.seeds))
    parser.add_argument("--epochs", type=int, default=defaults.epochs)
    parser.add_argument("--batch-size", type=int, default=defaults.batch_size)
    parser.add_argument(
        "--learning-rate",
        type=float,
        default=defaults.learning_rate,
        help=f"one of {', '.join(f'{rate:g}' for rate in LEARNING_RATES)} (default: %(default)g)",
    )
    parser.add_argument("--hidden-size", type=int, default=defaults.hidden_size)
    parser.add_argument(
        "--max-frame-step",
        type=int,
        default=defaults.max_frame_step,
        help="frame-rate augmentation: random step from 1 to this value (default 1: off)",
    )
    parser.add_argument(
        "--output", type=Path, help="default: <data>/results/<run name>_experiment.json"
    )
    parser.add_argument("--device", choices=("cpu", "mps", "cuda"), default="cpu")
    args = parser.parse_args()
    if args.max_frame_step < 1:
        parser.error("--max-frame-step must be 1 or more")
    if args.device == "cuda" and not torch.cuda.is_available():
        parser.error("--device cuda was requested, but CUDA is not available on this machine")

    protocol = ExperimentProtocol(
        epochs=args.epochs,
        batch_size=args.batch_size,
        learning_rate=args.learning_rate,
        hidden_size=args.hidden_size,
        seeds=tuple(args.seeds),
        max_frame_step=args.max_frame_step,
    )
    name = run_name(args.model, protocol)
    output = args.output or args.data / "results" / f"{name}_experiment.json"

    def show(result: SeedResult) -> None:
        print(
            f"seed {result.seed}: best epoch {result.best_epoch}, val top1 {result.top1:.3f}, "
            f"top5 {result.top5:.3f}, macro-F1 {result.macro_f1:.3f}, "
            f"{result.seconds_per_epoch:.1f} s/epoch",
            flush=True,
        )

    summary = run_experiment(
        args.model, protocol, args.manifest, args.data, torch.device(args.device), show
    )
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(summary, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    print(f"summary: {output}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
