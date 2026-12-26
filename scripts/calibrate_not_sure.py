"""Choose the "I'm not sure" rule of Practice on the validation split (issue #192).

Usage:
    uv run python scripts/calibrate_not_sure.py [--model FILE] [--step 5]
        [--output FILE] [--golden FILE]

Each validation video is cut to every k-th frame (default 5: a steady 5 fps, as Practice
sends frames), normalised and scored with the ONNX model (ONNX Runtime, CPU). Then every
rule (family and threshold) is applied to each right attempt (the chosen sign is the true
sign) and each wrong attempt (any other sign). The rule is chosen as written in
``sanket.practice_rule.choose``. The test split is never read.

It writes the results to ``--output`` and test cases for the TypeScript port to
``--golden``.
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
from sanket.frame_rate import SOURCE_FPS, every_kth
from sanket.include50 import FULL_MANIFEST, class_list, load_manifest
from sanket.normalization import normalize
from sanket.practice_rule import (
    FAMILIES,
    MAX_FALSE_LOOKS_LIKE,
    Outcome,
    as_dict,
    choose,
    evaluate_all,
    golden_cases,
    probabilities,
)

DEFAULT_MODEL = Path("data/include50/onnx/transformer-frame-step6-seed2.onnx")
DEFAULT_GOLDEN = Path("web/lib/fixtures/practice-rule-golden.json")
SHOWN = (0.0, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.95)


def onnx_scorer(model: Path) -> Any:
    """A function that gives the scores of one batch with ONNX Runtime on the CPU."""
    import onnxruntime

    session = onnxruntime.InferenceSession(str(model), providers=["CPUExecutionProvider"])

    def score(landmarks: np.ndarray, mask: np.ndarray, lengths: np.ndarray) -> np.ndarray:
        inputs = {"landmarks": landmarks, "mask": mask, "lengths": lengths}
        return np.asarray(session.run(["scores"], inputs)[0], dtype=np.float32)

    return score


def percent(value: float) -> str:
    return f"{100 * value:.1f}%"


def row(outcome: Outcome) -> str:
    rule = outcome.rule
    return (
        f"| {rule.family} | {rule.threshold:.2f} | {percent(outcome.right_looks_like)} "
        f"| {percent(outcome.right_not_sure)} | {percent(outcome.right_does_not_look_like)} "
        f"| {outcome.wrong_videos_looks_like} ({percent(outcome.wrong_videos_share)}) "
        f"| {100 * outcome.wrong_pairs_looks_like:.2f}% | {percent(outcome.wrong_pairs_not_sure)} "
        f"| {'yes' if outcome.passes else 'no'} |"
    )


def best_or_none(outcomes: list[Outcome]) -> Outcome | None:
    """The chosen rule, or None if no rule passes."""
    try:
        return choose(outcomes)
    except ValueError:
        return None


def closest(outcomes: list[Outcome]) -> Outcome:
    """The rule with the fewest videos that give "Looks like" to a wrong sign."""
    return min(outcomes, key=lambda o: (o.wrong_videos_looks_like, -o.right_looks_like))


def report(outcomes: list[Outcome], best: Outcome | None) -> str:
    """The tables for docs/web/practice-rule.md."""
    header = [
        "| Family | Threshold | Right: looks like | Right: not sure | Right: does not "
        "| Wrong sign gets looks like (videos) | Wrong pairs: looks like "
        "| Wrong pairs: not sure | Passes |",
        "|---|---|---|---|---|---|---|---|---|",
    ]
    lines = []
    for family in FAMILIES:
        lines += [f"{family}:", "", *header]
        lines += [
            row(o)
            for o in outcomes
            if o.rule.family == family and any(abs(o.rule.threshold - t) < 1e-9 for t in SHOWN)
        ]
        of_family = [o for o in outcomes if o.rule.family == family]
        best_of_family = best_or_none(of_family)
        if best_of_family is None:
            lines += ["", f"No {family} rule passes. Closest:", "", *header]
            lines += [row(closest(of_family)), ""]
        else:
            lines += ["", f"Best {family} rule:", "", *header, row(best_of_family), ""]
    if best is None:
        lines += ["Chosen rule: none. No rule passes."]
    else:
        lines += ["Chosen rule:", "", *header, row(best)]
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("--model", type=Path, default=DEFAULT_MODEL, help="the ONNX model")
    parser.add_argument(
        "--manifest", type=Path, default=FULL_MANIFEST, help="default: full INCLUDE"
    )
    parser.add_argument("--data", type=Path, default=Path("data/include50"))
    parser.add_argument("--step", type=int, default=5, help="keep every k-th frame (5: 5 fps)")
    parser.add_argument("--output", type=Path, help="default: <data>/results/practice-rule.json")
    parser.add_argument("--golden", type=Path, default=DEFAULT_GOLDEN)
    args = parser.parse_args()
    if args.step < 1:
        parser.error("--step must be 1 or more")
    if not args.model.is_file():
        parser.error(f"--model {args.model} does not exist (see docs/web/onnx.md)")

    videos = load_manifest(args.manifest)
    classes = class_list(videos)
    index = {label: position for position, label in enumerate(classes)}
    val = [video for video in videos if video.split == "val"]
    score = onnx_scorer(args.model)

    rows, targets, names, unusable = [], [], [], []
    for video in val:
        sample = load_sample(landmark_path(args.data, video))
        if sample.label != video.label:
            print(
                f"error: label mismatch for {video.path}: manifest {video.label!r}, "
                f"file {sample.label!r}"
            )
            return 1
        try:
            normalised = normalize(every_kth(sample, args.step))
        except ValueError:
            unusable.append(video.path)
            continue
        batch = collate([normalised], classes)
        rows.append(score(batch.landmarks, batch.mask, batch.lengths)[0])
        targets.append(index[video.label])
        names.append(Path(video.path).stem)
    # The rule is chosen on the whole validation split, never on a smaller set.
    if unusable:
        print(
            f"error: {len(unusable)} validation videos cannot be used at every {args.step}th "
            f"frame (no frame with both shoulders), so no rule is chosen: {', '.join(unusable)}"
        )
        return 1
    if not rows:
        print("error: no validation video in the manifest")
        return 1
    scores, target_array = np.stack(rows), np.array(targets)
    if scores.shape[1] != len(classes):
        print(f"error: the model gives {scores.shape[1]} scores, the manifest has {len(classes)}")
        return 1

    outcomes = evaluate_all(scores, target_array)
    best = best_or_none(outcomes)
    probs = probabilities(scores)
    wrong = probs.argmax(axis=1) != target_array
    wrong_top = sorted((float(p) for p in probs.max(axis=1)[wrong]), reverse=True)
    top1 = float(1 - wrong.mean())
    print(
        f"val: {len(rows)} videos, every {args.step}th frame (about {SOURCE_FPS / args.step:.1f}"
        f" fps), model {args.model.name}, top-1 {top1:.3f}"
    )
    print(f"Accept: at most {MAX_FALSE_LOOKS_LIKE:.0%} of videos give 'Looks like' to a wrong sign")
    print(report(outcomes, best))
    print(
        f"Top probability of the {len(wrong_top)} wrong videos, highest first: "
        + ", ".join(f"{p:.4f}" for p in wrong_top)
    )

    output = args.output or args.data / "results" / "practice-rule.json"
    output.parent.mkdir(parents=True, exist_ok=True)
    data = {
        "videos": len(rows),
        "step": args.step,
        "top1": top1,
        "chosen": None if best is None else as_dict(best),
        "wrong_top_probabilities": wrong_top,
        "outcomes": [as_dict(o) for o in outcomes],
    }
    output.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print(f"results: {output}")
    if best is None:
        print("error: no rule passes, so no golden file was written")
        return 1

    golden = {
        "issue": 192,
        "model": args.model.name,
        "rule": {"family": best.rule.family, "threshold": best.rule.threshold},
        "cases": golden_cases(best.rule, scores, target_array, names),
    }
    args.golden.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(golden, separators=(",", ":"), allow_nan=False) + "\n"
    args.golden.write_text(text, encoding="utf-8")
    print(f"golden: {args.golden} ({len(golden['cases'])} cases)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
