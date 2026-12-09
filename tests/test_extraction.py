import hashlib
from pathlib import Path
from types import SimpleNamespace

import numpy as np
import pytest

from sanket import extraction
from sanket.landmarks import LEFT_HAND, POSE, RIGHT_HAND, LandmarkSample


def _points(count: int) -> list[SimpleNamespace]:
    return [SimpleNamespace(x=0.5, y=0.25, z=0.1) for _ in range(count)]


def _result(pose: int = 33, left: int = 21, right: int = 21) -> SimpleNamespace:
    return SimpleNamespace(
        pose_landmarks=_points(pose),
        left_hand_landmarks=_points(left),
        right_hand_landmarks=_points(right),
    )


def test_aspect_scales_x_and_z_only() -> None:
    points, mask = extraction.frame_arrays(_result(), aspect=2.0)

    assert mask.all()
    np.testing.assert_allclose(points, np.tile([1.0, 0.25, 0.2], (75, 1)), rtol=1e-6)


def test_missing_region_is_zero_and_masked() -> None:
    points, mask = extraction.frame_arrays(_result(left=0), aspect=1.0)

    assert mask[POSE].all()
    assert mask[RIGHT_HAND].all()
    assert not mask[LEFT_HAND].any()
    assert not points[LEFT_HAND].any()


def test_unexpected_point_count() -> None:
    with pytest.raises(ValueError, match="expected 21"):
        extraction.frame_arrays(_result(right=20), aspect=1.0)


def test_save_and_load(tmp_path: Path, sample: LandmarkSample) -> None:
    path = tmp_path / "a" / "b.npz"

    extraction.save_sample(sample, path)
    loaded = extraction.load_sample(path)

    np.testing.assert_array_equal(loaded.landmarks, sample.landmarks)
    np.testing.assert_array_equal(loaded.mask, sample.mask)
    assert loaded.label == sample.label
    assert list(path.parent.iterdir()) == [path]


def test_resolve_video_allows_another_extension(tmp_path: Path) -> None:
    (tmp_path / "MVI_1.MP4").touch()
    (tmp_path / "MVI_1.txt").touch()

    assert extraction.resolve_video(tmp_path, "MVI_1.MOV").name.lower() == "mvi_1.mp4"


def test_resolve_video_missing(tmp_path: Path) -> None:
    with pytest.raises(FileNotFoundError, match="found 0"):
        extraction.resolve_video(tmp_path, "MVI_2.MOV")


def test_check_model(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    model = tmp_path / "model.task"
    model.write_bytes(b"model")
    monkeypatch.setattr(extraction, "MODEL_SHA256", hashlib.sha256(b"model").hexdigest())
    extraction.check_model(model)

    model.write_bytes(b"changed")
    with pytest.raises(ValueError, match="checksum"):
        extraction.check_model(model)
