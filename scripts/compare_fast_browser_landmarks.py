"""Compare browser landmark JSONs of two extractors on the same videos."""

import argparse
import json
from pathlib import Path

import numpy as np
import numpy.typing as npt

FloatArray = npt.NDArray[np.float64]
BoolArray = npt.NDArray[np.bool_]

REGIONS = {"pose": (0, 33), "left hand": (33, 54), "right hand": (54, 75)}
LEFT_SHOULDER, RIGHT_SHOULDER = 11, 12


def load_sample(path: Path) -> tuple[FloatArray, BoolArray]:
    """Read one landmark JSON as points (T, 75, 3) and mask (T, 75)."""
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
        points = np.asarray(raw["landmarks"], dtype=np.float64)
        mask = np.asarray(raw["mask"], dtype=bool)
    except (KeyError, json.JSONDecodeError) as error:
        raise ValueError(f"{path} is not a valid landmark file: {error!r}") from error
    if points.ndim != 3 or points.shape[1:] != (75, 3) or mask.shape != points.shape[:2]:
        raise ValueError(
            f"{path} has landmarks {points.shape} and mask {mask.shape}, "
            "expected (T, 75, 3) and (T, 75)"
        )
    return points, mask


def shoulder_width(points: FloatArray, mask: BoolArray) -> float:
    """Median shoulder width (x, y) over frames where both shoulders are detected."""
    both = mask[:, LEFT_SHOULDER] & mask[:, RIGHT_SHOULDER]
    if not both.any():
        raise ValueError("no frame has both shoulders detected")
    gap = points[both, LEFT_SHOULDER, :2] - points[both, RIGHT_SHOULDER, :2]
    width = float(np.median(np.linalg.norm(gap, axis=1)))
    if not np.isfinite(width) or width <= 0:
        raise ValueError(f"shoulder width must be positive and finite, got {width}")
    return width


def main() -> None:
    """Print per-video and pooled distances, left/right swaps and detection agreement."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--reference", type=Path, required=True, help="Holistic JSON folder")
    parser.add_argument("--candidate", type=Path, required=True, help="Pose + Hand JSON folder")
    parser.add_argument("--suffix", required=True, help="candidate file suffix, e.g. pose-lite")
    args = parser.parse_args()

    totals = {name: [0.0, 0] for name in REGIONS}
    swapped = straight = 0
    agree = {
        "left hand": [0, 0, 0],
        "right hand": [0, 0, 0],
    }  # both, only reference, only candidate
    print(f"reference: {args.reference}")
    print(f"candidate: {args.candidate} (suffix {args.suffix})")
    print(f"{'video':10} {'pose':>8} {'left hand':>10} {'right hand':>11}  (x, y; shoulder widths)")
    ref_paths = sorted(args.reference.glob("*.json"))
    if not ref_paths:
        raise SystemExit(f"No JSON files found in {args.reference}")
    for ref_path in ref_paths:
        cand_path = args.candidate / f"{ref_path.stem}.{args.suffix}.json"
        ref, ref_mask = load_sample(ref_path)
        cand, cand_mask = load_sample(cand_path)
        if ref.shape != cand.shape:
            raise ValueError(f"{ref_path.stem}: reference {ref.shape} vs candidate {cand.shape}")
        width = shoulder_width(ref, ref_mask)
        row = []
        for name, (start, end) in REGIONS.items():
            dist = np.linalg.norm(ref[:, start:end, :2] - cand[:, start:end, :2], axis=2) / width
            valid = ref_mask[:, start:end] & cand_mask[:, start:end]
            total, count = float(dist[valid].sum()), int(valid.sum())
            totals[name][0] += total
            totals[name][1] += count
            row.append(f"{total / count:.4f}" if count else "n/a")
        print(f"{ref_path.stem:10} {row[0]:>8} {row[1]:>10} {row[2]:>11}")

        for name, index in (("left hand", 33), ("right hand", 54)):
            r, c = ref_mask[:, index], cand_mask[:, index]
            agree[name][0] += int((r & c).sum())
            agree[name][1] += int((r & ~c).sum())
            agree[name][2] += int((~r & c).sum())

        # Frames where both hands are detected in both files: are the slots swapped?
        full = ref_mask[:, 33:75].all(axis=1) & cand_mask[:, 33:75].all(axis=1)
        for t in np.flatnonzero(full):
            same = np.linalg.norm(ref[t, 33:75, :2] - cand[t, 33:75, :2], axis=1).sum()
            flipped = np.linalg.norm(
                ref[t, 33:75, :2] - np.concatenate([cand[t, 54:75, :2], cand[t, 33:54, :2]]),
                axis=1,
            ).sum()
            swapped += int(flipped < same)
            straight += int(flipped >= same)

    pooled = [f"{t / n:.4f}" if n else "n/a" for t, n in totals.values()]
    print(f"{'POOLED':10} {pooled[0]:>8} {pooled[1]:>10} {pooled[2]:>11}")
    print(f"Points compared: { {k: v[1] for k, v in totals.items()} }")
    print(
        f"Frames with both hands in both files: {swapped + straight}, left/right swapped: {swapped}"
    )
    for name, (both, only_ref, only_cand) in agree.items():
        print(
            f"{name}: detected by both {both}, only Holistic {only_ref}, only candidate {only_cand}"
        )


if __name__ == "__main__":
    main()
