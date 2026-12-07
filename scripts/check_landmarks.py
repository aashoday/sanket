"""Report how often each body part was detected in extracted landmark files.

Usage:
    uv run python scripts/check_landmarks.py [--data data/include50]
"""

import argparse
from pathlib import Path

from sanket.extraction import load_sample
from sanket.inspection import detection_rates


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=Path("data/include50"))
    args = parser.parse_args()

    root = args.data / "landmarks"
    files = sorted(root.rglob("*.npz"))
    if not files:
        print(f"no .npz files under {root}")
        return 1

    print(f"{'video':<42} {'frames':>6} {'pose':>6} {'left':>6} {'right':>6}")
    totals = {"pose": 0.0, "left_hand": 0.0, "right_hand": 0.0}
    for path in files:
        sample = load_sample(path)
        rates = detection_rates(sample)
        for part, rate in rates.items():
            totals[part] += rate
        name = str(path.relative_to(root).with_suffix(""))
        print(
            f"{name:<42} {len(sample.landmarks):>6} {rates['pose']:>6.0%} "
            f"{rates['left_hand']:>6.0%} {rates['right_hand']:>6.0%}"
        )

    mean = {part: total / len(files) for part, total in totals.items()}
    print(
        f"{'mean':<42} {'':>6} {mean['pose']:>6.0%} "
        f"{mean['left_hand']:>6.0%} {mean['right_hand']:>6.0%}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
