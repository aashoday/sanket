"""Measure how accuracy changes with fewer frames per second, on the validation split.

Usage:
    uv run python scripts/frame_rate_study.py --checkpoint FILE [--manifest FILE]
        [--steps 1 2 3 5 6] [--seed 0] [--interpolate] [--output FILE]

Each raw validation video is cut to every k-th frame, or to as many frames chosen at
random, then normalised and scored. With ``--interpolate``, the gaps are first filled
back to the full rate by linear interpolation. The table gives top-1, top-5 and the mean
number of frames for each setting. The test split is never read.
"""

import argparse
import json
import sys
from collections.abc import Sequence
from dataclasses import asdict
from pathlib import Path

import numpy as np
import torch

from sanket.dataset import landmark_path
from sanket.evaluation import load_checkpoint
from sanket.extraction import load_sample
from sanket.frame_rate import STEPS, drop, results_table, run_study
from sanket.include50 import FULL_MANIFEST, class_list, load_manifest
from sanket.landmarks import LandmarkSample
from sanket.training import make_batches

# Proposed rule of issue #161: top-1 at about 5 fps within 5 points of the full rate.
RULE_STEP = 5
RULE_MAX_DROP = 0.05


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--checkpoint", type=Path, required=True)
    parser.add_argument("--data", type=Path, default=Path("data/include50"))
    parser.add_argument(
        "--manifest", type=Path, default=FULL_MANIFEST, help="default: full INCLUDE"
    )
    parser.add_argument("--steps", type=int, nargs="+", default=list(STEPS))
    parser.add_argument("--seed", type=int, default=0, help="seed of the random cuts")
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--device", choices=("cpu", "mps", "cuda"), default="cpu")
    parser.add_argument(
        "--interpolate",
        action="store_true",
        help="fill the gaps back to the full rate by linear interpolation",
    )
    parser.add_argument(
        "--output",
        type=Path,
        help="default: <data>/results/frame-rate.json (frame-rate-interpolated.json)",
    )
    args = parser.parse_args()
    if min(args.steps) < 1 or 1 not in args.steps:
        parser.error("--steps must all be 1 or more, and include 1 (the full rate)")
    if args.device == "cuda" and not torch.cuda.is_available():
        parser.error("--device cuda was requested, but CUDA is not available on this machine")

    checkpoint = load_checkpoint(args.checkpoint)
    videos = load_manifest(args.manifest)
    if class_list(videos) != checkpoint.classes:
        print("error: the class list of the checkpoint differs from the manifest")
        return 1

    samples = []
    for video in videos:
        if video.split != "val":
            continue
        sample = load_sample(landmark_path(args.data, video))
        if sample.label != video.label:
            print(f"error: label mismatch for {video.path}")
            return 1
        samples.append(sample)

    device = torch.device(args.device)
    model = checkpoint.model.to(device).eval()

    def score(chosen: Sequence[LandmarkSample]) -> np.ndarray:
        scores = []
        with torch.no_grad():
            for batch in make_batches(chosen, checkpoint.classes, args.batch_size):
                landmarks = torch.from_numpy(batch.landmarks).to(device)
                mask = torch.from_numpy(batch.mask).to(device)
                lengths = torch.from_numpy(batch.lengths)
                scores.append(model(landmarks, mask, lengths).cpu().numpy())
        return np.concatenate(scores)

    results = run_study(
        samples,
        checkpoint.classes,
        score,
        sorted(set(args.steps)),
        args.seed,
        interpolated=args.interpolate,
    )

    print(f"val: {len(samples)} videos, checkpoint epoch {checkpoint.epoch}, seed {args.seed}")
    if args.interpolate:
        print("cut videos are filled back to the full rate by linear interpolation")
    print(results_table(results))
    verdict: dict[str, dict[str, float | bool]] = {}
    if RULE_STEP in args.steps:
        for random in (False, True):
            name = "random" if random else "even"
            lost = drop(results, RULE_STEP, random)
            verdict[name] = {"drop": lost, "passes": lost <= RULE_MAX_DROP}
            result = "passes" if lost <= RULE_MAX_DROP else "fails"
            print(
                f"rule ({name} 1/{RULE_STEP}): top-1 drop {lost * 100:.1f} points, "
                f"{result} (at most {RULE_MAX_DROP * 100:.0f})"
            )

    name = "frame-rate-interpolated.json" if args.interpolate else "frame-rate.json"
    output = args.output or args.data / "results" / name
    output.parent.mkdir(parents=True, exist_ok=True)
    report = {
        "split": "val",
        "videos": len(samples),
        "seed": args.seed,
        "interpolated": args.interpolate,
        "checkpoint": str(args.checkpoint),
        "results": [asdict(result) for result in results],
        "rule": {"step": RULE_STEP, "max_drop": RULE_MAX_DROP, **verdict},
    }
    output.write_text(json.dumps(report, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    print(f"results: {output}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
