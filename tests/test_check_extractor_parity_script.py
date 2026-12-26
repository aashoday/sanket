"""Run scripts/check_extractor_parity.py on synthetic videos and a tiny ONNX model."""

import csv
import importlib.util
import json
import sys
from pathlib import Path
from types import ModuleType

import numpy as np
import pytest
from helpers import make_sample

from sanket.extraction import save_sample
from sanket.landmarks import LEFT_HAND, LEFT_SHOULDER, RIGHT_SHOULDER, LandmarkSample

pytest.importorskip("onnx")
pytest.importorskip("onnxruntime")

from test_compare_browser_script import _tiny_model

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "check_extractor_parity.py"
ROWS = [
    ("Greetings/48. Hello/MVI_1.MOV", "48. Hello", "val"),
    ("Greetings/49. How are you/MVI_1.MOV", "49. How are you", "val"),
    ("Greetings/48. Hello/MVI_2.MOV", "48. Hello", "train"),
    ("Other/1. other/MVI_3.MOV", "1. other", "val"),
]


def _load_script() -> ModuleType:
    spec = importlib.util.spec_from_file_location("check_extractor_parity_script", SCRIPT)
    assert spec is not None
    assert spec.loader is not None
    script = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(script)
    return script


def _video(rng: np.random.Generator, label: str, frames: int) -> LandmarkSample:
    sample = make_sample(rng, frames=frames, label=label)
    sample.landmarks[:, LEFT_SHOULDER, :2] = [0.4, 0.5]
    sample.landmarks[:, RIGHT_SHOULDER, :2] = [0.6, 0.5]
    sample.mask[:, [LEFT_SHOULDER, RIGHT_SHOULDER]] = True
    return sample


def _write_json(sample: LandmarkSample, path: Path) -> None:
    data = {"landmarks": sample.landmarks.tolist(), "mask": sample.mask.tolist(), "label": ""}
    path.write_text(json.dumps(data))


@pytest.fixture
def dataset(tmp_path: Path, rng: np.random.Generator) -> dict[str, Path]:
    """Two curriculum val videos with Python and both browser files, plus two other rows."""
    data, browser = tmp_path / "data", tmp_path / "browser"
    browser.mkdir()
    manifest = tmp_path / "manifest.csv"
    with manifest.open("w", newline="", encoding="utf-8") as file:
        writer = csv.writer(file)
        writer.writerow(["video_path", "label", "split"])
        writer.writerows(ROWS)
    for path, label, _ in ROWS[:2]:
        python = _video(rng, label, frames=15)
        save_sample(python, (data / "landmarks" / path).with_suffix(".npz"))
        # The browser files hold the same frames that the page reads: 2, 7 and 12.
        steady = LandmarkSample(python.landmarks[2::5], python.mask[2::5], label)
        name = "Greetings-" + label.split(".")[0] + "-MVI_1"
        _write_json(steady, browser / f"{name}.json")
        _write_json(steady, browser / f"{name}.pose-lite.json")
    model = tmp_path / "tiny.onnx"
    _tiny_model(model)
    return {"data": data, "browser": browser, "manifest": manifest, "model": model}


def _run(monkeypatch: pytest.MonkeyPatch, dataset: dict[str, Path]) -> tuple[int, Path]:
    output = dataset["data"] / "extractor-parity.json"
    argv = ["check_extractor_parity.py", "--browser", str(dataset["browser"])]
    for option in ("model", "manifest", "data"):
        argv += [f"--{option}", str(dataset[option])]
    monkeypatch.setattr(sys, "argv", [*argv, "--output", str(output)])
    return _load_script().main(), output


def test_identical_landmarks_agree_on_the_curriculum_videos(
    monkeypatch: pytest.MonkeyPatch, dataset: dict[str, Path], capsys: pytest.CaptureFixture[str]
) -> None:
    code, output = _run(monkeypatch, dataset)

    assert code == 0
    report = json.loads(output.read_text())
    summary = report["summary"]
    assert report["step"] == 5
    assert summary["videos"] == 2
    assert summary["fast_agrees_with_python"] == summary["fast_agrees_with_holistic"] == 1.0
    assert summary["python_top1"] == summary["fast_top1"]
    assert summary["python_frames"] == summary["fast_frames"] == 3
    assert summary["missed_left_frames"] == 0
    assert summary["decision"] == "go"
    assert [video["path"] for video in report["videos"]] == [row[0] for row in ROWS[:2]]
    out = capsys.readouterr().out
    assert "2 videos of 2 curriculum signs, every 5th frame (5 fps)" in out
    assert "| (none) |" in out
    assert "Decision: **go**" in out


def test_a_missed_left_hand_is_listed(
    monkeypatch: pytest.MonkeyPatch, dataset: dict[str, Path], capsys: pytest.CaptureFixture[str]
) -> None:
    fast_file = dataset["browser"] / "Greetings-48-MVI_1.pose-lite.json"
    data = json.loads(fast_file.read_text())
    for frame in range(3):
        for point in range(LEFT_HAND.start, LEFT_HAND.stop):
            data["mask"][frame][point] = False
            data["landmarks"][frame][point] = [0.0, 0.0, 0.0]
    fast_file.write_text(json.dumps(data))

    code, output = _run(monkeypatch, dataset)

    assert code == 0
    summary = json.loads(output.read_text())["summary"]
    # Every point is found in the synthetic videos: 3 frames each with a left hand.
    assert (summary["holistic_left_frames"], summary["missed_left_frames"]) == (6, 3)
    assert summary["missed_left_share"] == 0.5
    assert "misses the left hand in 3 of the 6 frames" in capsys.readouterr().out


def test_a_missing_pose_lite_file_is_an_error(
    monkeypatch: pytest.MonkeyPatch, dataset: dict[str, Path], capsys: pytest.CaptureFixture[str]
) -> None:
    (dataset["browser"] / "Greetings-49-MVI_1.pose-lite.json").unlink()

    code, _ = _run(monkeypatch, dataset)

    assert code == 1
    assert "1 browser files are missing, for example Greetings-49-MVI_1.pose-lite.json" in (
        capsys.readouterr().out
    )


def test_different_frame_counts_are_an_error(
    monkeypatch: pytest.MonkeyPatch, dataset: dict[str, Path], capsys: pytest.CaptureFixture[str]
) -> None:
    fast_file = dataset["browser"] / "Greetings-48-MVI_1.pose-lite.json"
    data = json.loads(fast_file.read_text())
    fast_file.write_text(
        json.dumps({**data, "landmarks": data["landmarks"][:2], "mask": data["mask"][:2]})
    )

    code, _ = _run(monkeypatch, dataset)

    assert code == 1
    assert "Holistic has 3 frames, Pose + Hand 2" in capsys.readouterr().out


def test_python_and_browser_frame_counts_must_match(
    monkeypatch: pytest.MonkeyPatch,
    dataset: dict[str, Path],
    capsys: pytest.CaptureFixture[str],
    rng: np.random.Generator,
) -> None:
    path = dataset["data"] / "landmarks" / "Greetings" / "48. Hello" / "MVI_1.npz"
    save_sample(_video(rng, "48. Hello", frames=20), path)  # 4 frames at step 5, not 3

    code, _ = _run(monkeypatch, dataset)

    assert code == 1
    assert "Python has 4 frames, Holistic 3" in capsys.readouterr().out


def test_a_label_mismatch_is_an_error(
    monkeypatch: pytest.MonkeyPatch,
    dataset: dict[str, Path],
    capsys: pytest.CaptureFixture[str],
    rng: np.random.Generator,
) -> None:
    path = dataset["data"] / "landmarks" / "Greetings" / "48. Hello" / "MVI_1.npz"
    save_sample(_video(rng, "49. How are you", frames=15), path)

    code, _ = _run(monkeypatch, dataset)

    assert code == 1
    assert "label mismatch for Greetings/48. Hello/MVI_1.MOV" in capsys.readouterr().out


def test_a_manifest_without_curriculum_videos_is_an_error(
    monkeypatch: pytest.MonkeyPatch,
    dataset: dict[str, Path],
    capsys: pytest.CaptureFixture[str],
) -> None:
    with dataset["manifest"].open("w", newline="", encoding="utf-8") as file:
        writer = csv.writer(file)
        writer.writerow(["video_path", "label", "split"])
        writer.writerows([ROWS[3], ("Greetings/48. Hello/MVI_1.MOV", "48. Hello", "train")])

    code, _ = _run(monkeypatch, dataset)

    assert code == 1
    assert "no validation video of the curriculum signs" in capsys.readouterr().out


@pytest.mark.parametrize(
    ("extra", "message"),
    [(["--step", "0"], "--step must be 1 or more"), (["--model", "nope.onnx"], "does not exist")],
)
def test_bad_options_are_refused(
    monkeypatch: pytest.MonkeyPatch,
    dataset: dict[str, Path],
    capsys: pytest.CaptureFixture[str],
    extra: list[str],
    message: str,
) -> None:
    argv = ["check_extractor_parity.py", "--browser", str(dataset["browser"]), *extra]
    monkeypatch.setattr(sys, "argv", argv)

    with pytest.raises(SystemExit):
        _load_script().main()

    assert message in capsys.readouterr().err


def test_a_browser_path_that_is_not_a_folder_is_refused(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr(
        sys, "argv", ["check_extractor_parity.py", "--browser", str(tmp_path / "x")]
    )

    with pytest.raises(SystemExit):
        _load_script().main()

    assert "is not a folder" in capsys.readouterr().err
