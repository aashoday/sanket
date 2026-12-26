"""Check that Pose lite + Hand gives the same signs as Holistic and Python (issue #190).

Usage:
    uv run python scripts/check_extractor_parity.py --browser FOLDER
        [--step 5] [--model FILE] [--output FILE]

The videos are the validation videos of the 40 signs of docs/web/curriculum.md. FOLDER
holds two JSON files per video, saved by the batch mode of the web page ``/spike/landmarks``
at 25 / step frames per second: ``<name>.json`` from Holistic and ``<name>.pose-lite.json``
from Pose lite + Hand, where ``<name>`` is like ``Greetings-48-MVI_0039``. The Python
landmarks are cut to the same frames. All three are normalised and scored by the ONNX
model (ONNX Runtime, CPU). The test split is never read.
"""

import argparse
import json
import sys
from pathlib import Path
from typing import Any

import numpy as np

from sanket.batching import collate
from sanket.dataset import landmark_path
from sanket.extraction import load_sample
from sanket.extractor_parity import (
    FAST_SUFFIX,
    ExtractorResult,
    as_dict,
    compare_extractors,
    curriculum_videos,
    parity_name,
    steady_frames,
    summarize_extractors,
)
from sanket.include50 import FULL_MANIFEST, class_list, load_manifest
from sanket.landmarks import LandmarkSample
from sanket.parity import load_browser_sample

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


def percent(value: Any) -> str:
    return f"{100 * float(value):.1f}%"


def sign(top1: str | None) -> str:
    """A class without its number: "48. Hello" becomes "Hello"."""
    return "not usable" if top1 is None else top1.split(". ", 1)[-1]


def report(summary: dict[str, Any], results: list[ExtractorResult]) -> str:
    """The tables for docs/web/parity.md."""
    s = summary
    lines = [
        "| | Python | Holistic (browser) | Pose lite + Hand (browser) |",
        "|---|---|---|---|",
        f"| Top-1 accuracy | {percent(s['python_top1'])} | {percent(s['holistic_top1'])} "
        f"| {percent(s['fast_top1'])} |",
        f"| Same sign as Python | | {percent(s['holistic_agrees_with_python'])} "
        f"| {percent(s['fast_agrees_with_python'])} |",
        f"| Left hand found | {percent(s['python_left_hand'])} "
        f"| {percent(s['holistic_left_hand'])} | {percent(s['fast_left_hand'])} |",
        f"| Right hand found | {percent(s['python_right_hand'])} "
        f"| {percent(s['holistic_right_hand'])} | {percent(s['fast_right_hand'])} |",
        f"| Mean frames | {s['python_frames']:.1f} | {s['holistic_frames']:.1f} "
        f"| {s['fast_frames']:.1f} |",
        f"| Not usable (no shoulders) | {s['python_unusable']} | {s['holistic_unusable']} "
        f"| {s['fast_unusable']} |",
        "",
        f"Pose lite + Hand gives the same sign as Holistic on "
        f"{percent(s['fast_agrees_with_holistic'])} of {s['videos']} videos.",
        f"Missed left hands: Pose lite + Hand misses the left hand in {s['missed_left_frames']} "
        f"of the {s['holistic_left_frames']} frames where Holistic finds it "
        f"({percent(s['missed_left_share'])}). Holistic with those left hands removed: "
        f"top-1 {percent(s['holistic_without_missed_top1'])} "
        f"(Holistic {percent(s['holistic_top1'])}).",
        f"Rule: {s['rule']}. Decision: **{s['decision']}**.",
        "",
        "| Video | Sign | Python | Holistic | Pose + Hand | Holistic without missed left "
        "| Left hand missed | p(sign) Python / Holistic / Pose + Hand |",
        "|---|---|---|---|---|---|---|---|",
    ]
    for r in results:
        if not (r.differs or r.holistic_without_missed.top1 != r.holistic.top1):
            continue
        missed = f"{r.missed_left_frames} of {r.holistic_left_frames}"
        lines.append(
            f"| {Path(r.path).stem} | {sign(r.label)} | {sign(r.python.top1)} "
            f"| {sign(r.holistic.top1)} | {sign(r.fast.top1)} "
            f"| {sign(r.holistic_without_missed.top1)} | {missed} "
            f"| {r.python.true_probability:.2f} / {r.holistic.true_probability:.2f} "
            f"/ {r.fast.true_probability:.2f} |"
        )
    if lines[-1].startswith("|---"):
        lines.append("| (none) | | | | | | | |")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("--browser", type=Path, required=True, help="folder of browser JSON files")
    parser.add_argument("--step", type=int, default=5, help="browser fps = 25 / step (default 5)")
    parser.add_argument("--model", type=Path, default=DEFAULT_MODEL, help="the ONNX model")
    parser.add_argument(
        "--manifest", type=Path, default=FULL_MANIFEST, help="default: full INCLUDE"
    )
    parser.add_argument("--data", type=Path, default=Path("data/include50"))
    parser.add_argument("--output", type=Path, help="default: <data>/results/extractor-parity.json")
    args = parser.parse_args()
    if args.step < 1:
        parser.error("--step must be 1 or more")
    if not args.browser.is_dir():
        parser.error(f"--browser {args.browser} is not a folder")
    if not args.model.is_file():
        parser.error(f"--model {args.model} does not exist (see docs/web/onnx.md)")

    videos = load_manifest(args.manifest)
    classes = class_list(videos)
    chosen = curriculum_videos(videos)
    if not chosen:
        print("error: the manifest has no validation video of the curriculum signs")
        return 1
    names = [parity_name(video.path) for video in chosen]
    if len(set(names)) != len(names):
        print("error: two videos have the same file name")
        return 1
    files = [(args.browser / f"{n}.json", args.browser / f"{n}.{FAST_SUFFIX}.json") for n in names]
    missing = [path.name for pair in files for path in pair if not path.is_file()]
    if missing:
        print(f"error: {len(missing)} browser files are missing, for example {missing[0]}")
        return 1

    score = onnx_scorer(args.model, classes)
    results = []
    for video, (holistic_file, fast_file) in zip(chosen, files, strict=True):
        python = load_sample(landmark_path(args.data, video))
        if python.label != video.label:
            print(f"error: label mismatch for {video.path}")
            return 1
        holistic = load_browser_sample(holistic_file, video.label)
        fast = load_browser_sample(fast_file, video.label)
        try:
            result = compare_extractors(
                video, steady_frames(python, args.step), holistic, fast, classes, score
            )
        except ValueError as error:
            print(f"error: {video.path}: {error}")
            return 1
        results.append(result)

    summary = summarize_extractors(results)
    signs = len({video.label for video in chosen})
    print(
        f"val: {len(results)} videos of {signs} curriculum signs, every {args.step}th frame "
        f"({25 / args.step:g} fps), model {args.model.name}"
    )
    print(report(summary, results))

    output = args.output or args.data / "results" / "extractor-parity.json"
    output.parent.mkdir(parents=True, exist_ok=True)
    data = {"step": args.step, "summary": summary, "videos": [as_dict(r) for r in results]}
    output.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print(f"results: {output}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
