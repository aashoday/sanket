"""Export a checkpoint to ONNX and check that ONNX Runtime gives the same scores.

Usage:
    uv run python scripts/export_onnx.py --checkpoint FILE --output FILE.onnx [--opset 18]
        [--manifest FILE --compare 50 --golden FILE.json]

The ONNX packages are in the optional ``onnx`` dependency group. With ``--compare N``,
the first N videos of the validation split are scored by PyTorch and by ONNX Runtime.
The test split is never read here.
"""

import argparse
import json
import sys
from pathlib import Path

from sanket.dataset import load_split
from sanket.evaluation import load_checkpoint
from sanket.experiment import sha256_file
from sanket.include50 import MANIFEST, class_list, load_manifest
from sanket.landmarks import LandmarkSample
from sanket.onnx_export import DEFAULT_OPSET, compare, export_onnx, golden_vectors, onnx_session

MAX_ABS_DIFF = 1e-4
GOLDEN_VECTORS = 5
GOLDEN_FRAMES = 12
GOLDEN_MAX_BYTES = 200_000


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--checkpoint", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True, help="the .onnx file to write")
    parser.add_argument("--opset", type=int, default=DEFAULT_OPSET)
    parser.add_argument("--data", type=Path, default=Path("data/include50"))
    parser.add_argument("--manifest", type=Path, default=MANIFEST, help="default: INCLUDE-50")
    parser.add_argument(
        "--compare", type=int, default=0, help="number of val videos to compare (0: none)"
    )
    parser.add_argument("--golden", type=Path, help="write golden vectors to this JSON file")
    args = parser.parse_args()
    if args.compare < 0:
        parser.error("--compare must be 0 or more")

    checkpoint = load_checkpoint(args.checkpoint)

    # Check the class list and the number of val videos before writing any file.
    samples: list[LandmarkSample] = []
    if args.compare or args.golden:
        videos = load_manifest(args.manifest)
        if class_list(videos) != checkpoint.classes:
            print("error: the class list of the checkpoint differs from the manifest")
            return 1
        samples, _ = load_split(args.data, videos, "val")
        needed = max(args.compare, GOLDEN_VECTORS if args.golden else 0)
        if len(samples) < needed:
            print(f"error: {needed} val videos are needed, but only {len(samples)} were loaded")
            return 1

    export_onnx(checkpoint.model, args.output, args.opset)
    size = args.output.stat().st_size
    print(f"onnx: {args.output}, {size} bytes, opset {args.opset}")
    print(f"sha256 {sha256_file(args.output)}")
    status = 0

    if args.compare:
        result = compare(
            checkpoint.model,
            onnx_session(args.output),
            samples[: args.compare],
            checkpoint.classes,
        )
        print(
            f"compare: {result.videos} val videos, largest logit difference "
            f"{result.max_abs_diff:.2e}, top-1 agreement {result.top1_agreement:.1%}"
        )
        if result.max_abs_diff > MAX_ABS_DIFF or result.top1_agreement < 1.0:
            print(f"error: the difference must be {MAX_ABS_DIFF} or less, with 100% agreement")
            status = 1

    if args.golden:
        golden = golden_vectors(
            checkpoint.model, samples[:GOLDEN_VECTORS], checkpoint.classes, GOLDEN_FRAMES
        )
        text = json.dumps(golden, separators=(",", ":"), allow_nan=False) + "\n"
        if len(text.encode()) > GOLDEN_MAX_BYTES:
            print(f"error: the golden file would be larger than {GOLDEN_MAX_BYTES} bytes")
            return 1
        args.golden.parent.mkdir(parents=True, exist_ok=True)
        args.golden.write_text(text, encoding="utf-8")
        print(f"golden: {args.golden}, {GOLDEN_VECTORS} vectors, {len(text.encode())} bytes")
    return status


if __name__ == "__main__":
    sys.exit(main())
