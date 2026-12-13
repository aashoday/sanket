"""Evaluate a checkpoint on one split of INCLUDE-50 or full INCLUDE and write the results.

Usage:
    uv run python scripts/evaluate_include50.py [--manifest FILE] [--split val|test] [--output FILE]

The default manifest is INCLUDE-50. Use ``--manifest src/sanket/include.csv`` for a
checkpoint trained on full INCLUDE.

The default split is test. Look at the test results only when the model is final.
"""

import argparse
import sys
from pathlib import Path

import torch

from sanket.dataset import load_split
from sanket.evaluation import evaluate, load_checkpoint, make_report, write_report
from sanket.include50 import MANIFEST, class_list, load_manifest


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=Path("data/include50"))
    parser.add_argument("--manifest", type=Path, default=MANIFEST, help="default: INCLUDE-50")
    parser.add_argument("--checkpoint", type=Path, help="default: <data>/checkpoints/best.pt")
    parser.add_argument("--split", choices=("val", "test"), default="test")
    parser.add_argument("--output", type=Path, help="default: <data>/results/<split>.json")
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--device", choices=("cpu", "mps"), default="cpu")
    args = parser.parse_args()

    checkpoint = load_checkpoint(args.checkpoint or args.data / "checkpoints" / "best.pt")
    videos = load_manifest(args.manifest)
    if class_list(videos) != checkpoint.classes:
        print("error: the class list of the checkpoint differs from the manifest")
        return 1

    samples, _ = load_split(args.data, videos, args.split)
    evaluation = evaluate(
        checkpoint.model, samples, checkpoint.classes, args.batch_size, torch.device(args.device)
    )
    report = make_report(evaluation, checkpoint, args.split)
    output = args.output or args.data / "results" / f"{args.split}.json"
    write_report(report, output)

    metrics = evaluation.metrics
    print(f"split {args.split}: {len(samples)} videos, checkpoint epoch {checkpoint.epoch}")
    print(f"top-1 {metrics.top1:.3f}  top-5 {metrics.top5:.3f}  macro-F1 {metrics.macro_f1:.3f}")
    print(f"results: {output}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
