"""Check that browser landmarks give the same signs as Python landmarks (issue #160).

Usage:
    uv run python scripts/compare_browser_landmarks.py --browser FOLDER
        [--model FILE] [--videos 50] [--show 10] [--output FILE]

FOLDER holds one JSON file per video, saved by the batch mode of the web page
``/spike/landmarks`` and named after the video file (``MVI_5337.json``). For each of the
first N validation videos of the manifest, the browser and the Python landmarks are
normalised and scored by the ONNX model (ONNX Runtime, CPU). The test split is never read.
"""

import argparse
import json
import sys
from collections import Counter
from pathlib import Path
from typing import Any

import numpy as np

from sanket.batching import collate
from sanket.dataset import landmark_path
from sanket.extraction import load_sample
from sanket.include50 import FULL_MANIFEST, class_list, load_manifest
from sanket.landmarks import LandmarkSample
from sanket.parity import (
    VideoResult,
    as_dict,
    biggest_differences,
    compare_video,
    load_browser_sample,
    summarize,
)

DEFAULT_MODEL = Path("data/include50/onnx/transformer-frame-step6-seed2.onnx")


def onnx_scorer(model: Path, classes: list[str]) -> Any:
    """A function that scores one normalised sample with ONNX Runtime on the CPU."""
    import onnxruntime

    session = onnxruntime.InferenceSession(str(model), providers=["CPUExecutionProvider"])

    def score(sample: LandmarkSample) -> np.ndarray:
        batch = collate([sample], classes)
        inputs = {"landmarks": batch.landmarks, "mask": batch.mask, "lengths": batch.lengths}
        return np.asarray(session.run(["scores"], inputs)[0][0], dtype=np.float32)

    return score


def percent(value: float) -> str:
    return f"{100 * value:.1f}%"


def report(summary: dict[str, Any], worst: list[VideoResult]) -> str:
    """The tables for docs/web/parity.md."""
    lines = [
        "| | Python landmarks | Browser landmarks |",
        "|---|---|---|",
        f"| Top-1 accuracy | {percent(summary['python_top1'])} "
        f"| {percent(summary['browser_top1'])} |",
        f"| Left hand found | {percent(summary['python_left_hand'])} "
        f"| {percent(summary['browser_left_hand'])} |",
        f"| Right hand found | {percent(summary['python_right_hand'])} "
        f"| {percent(summary['browser_right_hand'])} |",
        f"| Mean frames | {summary['python_frames']:.1f} | {summary['browser_frames']:.1f} |",
        f"| Not usable (no shoulders) | {summary['python_unusable']} "
        f"| {summary['browser_unusable']} |",
        "",
        f"Top-1 agreement: {percent(summary['top1_agreement'])} of {summary['videos']} videos.",
        f"Rule: {summary['rule']}. Decision: **{summary['decision']}**.",
        "",
        "| Video | Sign | Python top-1 | Browser top-1 | Drop in p(sign) |",
        "|---|---|---|---|---|",
    ]
    lines.extend(
        f"| {Path(r.path).stem} | {r.label} | {r.python.top1} | {r.browser.top1} | {r.drop:+.2f} |"
        for r in worst
    )
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("--browser", type=Path, required=True, help="folder of browser JSON files")
    parser.add_argument("--model", type=Path, default=DEFAULT_MODEL, help="the ONNX model")
    parser.add_argument(
        "--manifest", type=Path, default=FULL_MANIFEST, help="default: full INCLUDE"
    )
    parser.add_argument("--data", type=Path, default=Path("data/include50"))
    parser.add_argument("--videos", type=int, default=50, help="first N validation videos")
    parser.add_argument("--show", type=int, default=10, help="videos listed that differ most")
    parser.add_argument("--output", type=Path, help="default: <data>/results/parity.json")
    args = parser.parse_args()
    if args.videos < 1 or args.show < 0:
        parser.error("--videos must be 1 or more and --show 0 or more")
    if not args.browser.is_dir():
        parser.error(f"--browser {args.browser} is not a folder")
    if not args.model.is_file():
        parser.error(f"--model {args.model} does not exist (see docs/web/onnx.md)")

    videos = load_manifest(args.manifest)
    classes = class_list(videos)
    chosen = [video for video in videos if video.split == "val"][: args.videos]
    stems = Counter(Path(video.path).stem for video in chosen)
    repeated = sorted(stem for stem, count in stems.items() if count > 1)
    if repeated:
        print(f"error: these video names are not unique: {', '.join(repeated)}")
        return 1
    missing = [v.path for v in chosen if not (args.browser / f"{Path(v.path).stem}.json").is_file()]
    if missing:
        print(f"error: {len(missing)} browser files are missing, for example {missing[0]}")
        return 1

    score = onnx_scorer(args.model, classes)
    results = []
    for video in chosen:
        python = load_sample(landmark_path(args.data, video))
        if python.label != video.label:
            print(f"error: label mismatch for {video.path}")
            return 1
        browser = load_browser_sample(args.browser / f"{Path(video.path).stem}.json", video.label)
        results.append(compare_video(video.path, video.label, python, browser, classes, score))

    summary = summarize(results)
    print(f"val: first {len(results)} videos, model {args.model.name}")
    print(report(summary, biggest_differences(results, args.show)))

    output = args.output or args.data / "results" / "parity.json"
    output.parent.mkdir(parents=True, exist_ok=True)
    data = {"summary": summary, "videos": [as_dict(r) for r in results]}
    output.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print(f"results: {output}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
