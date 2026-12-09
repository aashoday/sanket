"""Turn videos into landmark samples with MediaPipe.

MediaPipe and OpenCV are optional (``--extra extract``) and imported only when a
video is read.
"""

import hashlib
from pathlib import Path

import numpy as np

from sanket.landmarks import (
    LEFT_HAND,
    NUM_COORDS,
    NUM_LANDMARKS,
    POSE,
    RIGHT_HAND,
    LandmarkSample,
)

MODEL_SHA256 = "e2dab61191e2dcd0a15f943d8e3ed1dce13c82dfa597b9dd39f562975a50c3f8"
_REGIONS = (
    ("pose_landmarks", POSE),
    ("left_hand_landmarks", LEFT_HAND),
    ("right_hand_landmarks", RIGHT_HAND),
)
_VIDEO_SUFFIXES = (".mov", ".mp4")


def check_model(model: Path) -> None:
    """Raise if the model file is not the one the project was built with."""
    digest = hashlib.sha256(model.read_bytes()).hexdigest()
    if digest != MODEL_SHA256:
        raise ValueError(f"unexpected model checksum for {model}: {digest}")


def frame_arrays(result: object, aspect: float) -> tuple[np.ndarray, np.ndarray]:
    """Convert one HolisticLandmarker result into ``(75, 3)`` points and a mask.

    ``aspect`` is image width / height. MediaPipe scales x and z by the width and
    y by the height, so x and z are multiplied by it to give all axes one unit.
    """
    points = np.zeros((NUM_LANDMARKS, NUM_COORDS), dtype=np.float32)
    mask = np.zeros(NUM_LANDMARKS, dtype=np.bool_)
    for name, region in _REGIONS:
        found = getattr(result, name)
        if not found:
            continue
        expected = region.stop - region.start
        if len(found) != expected:
            raise ValueError(f"{name} has {len(found)} points, expected {expected}")
        points[region] = [(p.x * aspect, p.y, p.z * aspect) for p in found]
        mask[region] = True
    return points, mask


def resolve_video(root: Path, relative: str) -> Path:
    """Find a manifest video, allowing a different video file extension."""
    path = root / relative
    if path.is_file():
        return path
    matches = [
        candidate
        for candidate in path.parent.glob("*")
        if candidate.stem == path.stem and candidate.suffix.lower() in _VIDEO_SUFFIXES
    ]
    if len(matches) != 1:
        raise FileNotFoundError(f"expected one video for {relative}, found {len(matches)}")
    return matches[0]


def extract_video(video: Path, model: Path, label: str) -> LandmarkSample:
    """Run MediaPipe on the CPU over every frame of one video."""
    import cv2
    import mediapipe as mp

    vision = mp.tasks.vision
    options = vision.HolisticLandmarkerOptions(
        base_options=mp.tasks.BaseOptions(
            model_asset_path=str(model),
            delegate=mp.tasks.BaseOptions.Delegate.CPU,
        ),
        running_mode=vision.RunningMode.VIDEO,
    )
    capture = cv2.VideoCapture(str(video))
    fps = capture.get(cv2.CAP_PROP_FPS) or 25
    frames: list[tuple[np.ndarray, np.ndarray]] = []
    # A new landmarker per video, so tracking does not carry over between videos.
    with vision.HolisticLandmarker.create_from_options(options) as landmarker:
        while True:
            ok, frame = capture.read()
            if not ok:
                break
            image = mp.Image(
                image_format=mp.ImageFormat.SRGB,
                data=cv2.cvtColor(frame, cv2.COLOR_BGR2RGB),
            )
            result = landmarker.detect_for_video(image, int(len(frames) * 1000 / fps))
            height, width = frame.shape[:2]
            frames.append(frame_arrays(result, width / height))
    capture.release()
    if not frames:
        raise ValueError(f"no frames could be read from {video}")
    points, masks = zip(*frames, strict=True)
    return LandmarkSample(np.stack(points), np.stack(masks), label)


def save_sample(sample: LandmarkSample, path: Path) -> None:
    """Write a sample as ``.npz``. A stopped run never leaves a partial file."""
    path.parent.mkdir(parents=True, exist_ok=True)
    partial = path.with_name(f"{path.stem}.partial.npz")
    np.savez_compressed(partial, landmarks=sample.landmarks, mask=sample.mask, label=sample.label)
    partial.replace(path)


def load_sample(path: Path) -> LandmarkSample:
    """Read a sample written by :func:`save_sample` and validate it."""
    with np.load(path, allow_pickle=False) as data:
        return LandmarkSample(data["landmarks"], data["mask"], str(data["label"]))
