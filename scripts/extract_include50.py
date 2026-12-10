"""Extract landmarks for every video in a manifest. Finished files are skipped.

Usage:
    uv run --extra extract python scripts/extract_include50.py [--manifest FILE] [--limit N]

The default manifest is INCLUDE-50. For the full dataset, use src/sanket/include.csv.
"""

import argparse
import sys
from importlib.metadata import version
from pathlib import Path

from sanket.extraction import (
    MODEL_SHA256,
    check_model,
    extract_video,
    resolve_video,
    save_sample,
)
from sanket.include50 import MANIFEST, load_manifest


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=Path("data/include50"))
    parser.add_argument("--manifest", type=Path, default=MANIFEST)
    parser.add_argument("--limit", type=int, help="process only the first N videos")
    args = parser.parse_args()

    model = args.data / "holistic_landmarker.task"
    check_model(model)
    output = args.data / "landmarks"
    output.mkdir(parents=True, exist_ok=True)
    (output / "info.txt").write_text(
        f"mediapipe {version('mediapipe')}\nmodel sha256 {MODEL_SHA256}\n"
    )

    videos = load_manifest(args.manifest)[: args.limit]
    failed = []
    for number, video in enumerate(videos, start=1):
        target = (output / video.path).with_suffix(".npz")
        if target.exists():
            continue
        try:
            source = resolve_video(args.data / "videos", video.path)
            save_sample(extract_video(source, model, video.label), target)
        except Exception as error:  # report every bad video instead of stopping
            failed.append(f"{video.path}: {error}")
        print(f"{number}/{len(videos)} {video.path}", flush=True)

    (output / "failed.txt").write_text("".join(f"{line}\n" for line in failed))
    print(f"failed: {len(failed)}")
    for line in failed:
        print(line)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
