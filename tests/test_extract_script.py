import importlib.util
import sys
from pathlib import Path

import numpy as np
import pytest

from sanket.extraction import load_sample
from sanket.landmarks import LandmarkSample

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "extract_include50.py"


def test_manifest_option_selects_the_videos(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, sample: LandmarkSample
) -> None:
    spec = importlib.util.spec_from_file_location("extract_include50", SCRIPT)
    assert spec is not None
    assert spec.loader is not None
    script = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(script)

    manifest = tmp_path / "manifest.csv"
    manifest.write_text("video_path,label,split\nA/word/clip.MOV,word,train\n", encoding="utf-8")
    # The test needs no MediaPipe, no model file and no video.
    monkeypatch.setattr(script, "check_model", lambda model: None)
    monkeypatch.setattr(script, "version", lambda name: "0")
    monkeypatch.setattr(script, "resolve_video", lambda root, path: root / path)
    monkeypatch.setattr(script, "extract_video", lambda video, model, label: sample)
    argv = [str(SCRIPT), "--data", str(tmp_path), "--manifest", str(manifest)]
    monkeypatch.setattr(sys, "argv", argv)

    assert script.main() == 0

    written = sorted((tmp_path / "landmarks").rglob("*.npz"))
    assert written == [tmp_path / "landmarks" / "A" / "word" / "clip.npz"]
    np.testing.assert_array_equal(load_sample(written[0]).landmarks, sample.landmarks)
