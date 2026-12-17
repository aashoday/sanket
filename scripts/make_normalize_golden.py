"""Write golden vectors for the TypeScript port of the landmark normalisation.

Usage:
    uv run python scripts/make_normalize_golden.py [--data DIR] [--manifest FILE]
        [--output FILE] [--videos 5] [--frames 8]

The first validation videos in manifest order are read without normalisation, cut to
their first frames and rounded to 6 decimals. For each one the file holds the raw
landmarks, the mask and the output of ``sanket.normalization.normalize``. A video whose
first frames have no frame with both shoulders is skipped. The test split is never read.
"""

import argparse
import json
import sys
from pathlib import Path

from sanket.dataset import landmark_path
from sanket.extraction import load_sample
from sanket.include50 import FULL_MANIFEST, load_manifest
from sanket.landmarks import LandmarkSample
from sanket.normalization import normalization_golden

OUTPUT = Path("web/lib/fixtures/normalize-golden.json")
MAX_BYTES = 200_000


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=Path("data/include50"))
    parser.add_argument(
        "--manifest", type=Path, default=FULL_MANIFEST, help="default: full INCLUDE"
    )
    parser.add_argument("--output", type=Path, default=OUTPUT)
    parser.add_argument("--videos", type=int, default=5, help="number of val videos")
    parser.add_argument("--frames", type=int, default=8, help="frames kept per video")
    args = parser.parse_args()
    if args.videos < 1 or args.frames < 1:
        parser.error("--videos and --frames must be 1 or more")

    samples: list[LandmarkSample] = []
    skipped: list[str] = []
    for video in load_manifest(args.manifest):
        if len(samples) == args.videos:
            break
        if video.split != "val":
            continue
        sample = load_sample(landmark_path(args.data, video))
        try:
            normalization_golden([sample], args.frames)
        except ValueError:
            skipped.append(video.path)
            continue
        samples.append(sample)

    for path in skipped:
        print(f"skipped {path}: no frame with both shoulders in the first {args.frames}")
    if len(samples) < args.videos:
        print(f"error: {args.videos} val videos are needed, but only {len(samples)} were usable")
        return 1

    golden = normalization_golden(samples, args.frames)
    text = json.dumps(golden, separators=(",", ":"), allow_nan=False) + "\n"
    size = len(text.encode())
    if size > MAX_BYTES:
        print(f"error: the file would be {size} bytes, more than {MAX_BYTES}; use fewer --frames")
        return 1
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(text, encoding="utf-8")
    print(f"golden: {args.output}, {len(samples)} videos, {args.frames} frames, {size} bytes")
    return 0


if __name__ == "__main__":
    sys.exit(main())
