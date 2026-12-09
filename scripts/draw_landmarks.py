"""Draw saved landmarks on a video so extraction can be checked by eye.

Usage:
    uv run --extra extract python scripts/draw_landmarks.py "Animals/1. Dog/MVI_2978.MOV"
"""

import argparse
from pathlib import Path

from sanket.extraction import load_sample
from sanket.landmarks import LEFT_HAND, POSE, RIGHT_HAND

# Body part name, its landmark slice and its BGR colour.
PARTS = (
    ("pose", POSE, (0, 255, 0)),
    ("left", LEFT_HAND, (255, 128, 0)),
    ("right", RIGHT_HAND, (0, 0, 255)),
)


def main() -> int:
    import cv2

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("video", help="manifest path, e.g. 'Animals/1. Dog/MVI_2978.MOV'")
    parser.add_argument("--data", type=Path, default=Path("data/include50"))
    args = parser.parse_args()

    source = args.data / "videos" / args.video
    sample = load_sample((args.data / "landmarks" / args.video).with_suffix(".npz"))
    target = (args.data / "checks" / args.video).with_suffix(".mp4")
    target.parent.mkdir(parents=True, exist_ok=True)

    capture = cv2.VideoCapture(str(source))
    fps = capture.get(cv2.CAP_PROP_FPS) or 25
    writer = None
    for index in range(len(sample.landmarks)):
        ok, frame = capture.read()
        if not ok:
            break
        height, width = frame.shape[:2]
        if writer is None:
            fourcc = cv2.VideoWriter.fourcc(*"mp4v")
            writer = cv2.VideoWriter(str(target), fourcc, fps, (width, height))
        for row, (name, region, colour) in enumerate(PARTS):
            if not sample.mask[index, region].any():
                position = (10, 30 + 30 * row)
                cv2.putText(
                    frame, f"{name}: missing", position, cv2.FONT_HERSHEY_SIMPLEX, 0.9, colour, 2
                )
                continue
            # x was multiplied by width / height at extraction, so both axes scale by height.
            for x, y, _ in sample.landmarks[index, region]:
                cv2.circle(frame, (int(x * height), int(y * height)), 4, colour, -1)
        writer.write(frame)
    capture.release()
    if writer is None:
        print(f"could not read any frame from {source}")
        return 1
    writer.release()
    print(f"wrote {target}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
