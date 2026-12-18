"""Run scripts/compare_browser_landmarks.py on synthetic videos and a tiny ONNX model."""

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
from sanket.landmarks import LEFT_SHOULDER, RIGHT_SHOULDER, LandmarkSample

onnx = pytest.importorskip("onnx")
pytest.importorskip("onnxruntime")

CLASSES = ["sign_a", "sign_b", "sign_c"]
SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "compare_browser_landmarks.py"


def _load_script() -> ModuleType:
    spec = importlib.util.spec_from_file_location("compare_browser_script", SCRIPT)
    assert spec is not None
    assert spec.loader is not None
    script = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(script)
    return script


def _tiny_model(path: Path) -> None:
    """An ONNX model with the real inputs and output: scores = mean of masked points @ w."""
    from onnx import TensorProto, helper, numpy_helper

    weights = np.random.default_rng(0).normal(size=(225, len(CLASSES))).astype(np.float32)
    nodes = [
        helper.make_node("Cast", ["mask"], ["maskf"], to=TensorProto.FLOAT),
        helper.make_node("Unsqueeze", ["maskf", "axis3"], ["mask4"]),
        helper.make_node("Mul", ["landmarks", "mask4"], ["kept"]),
        helper.make_node("ReduceMean", ["kept", "axis1"], ["mean"], keepdims=0),
        helper.make_node("Flatten", ["mean"], ["flat"], axis=1),
        helper.make_node("MatMul", ["flat", "w"], ["scores"]),
    ]
    graph = helper.make_graph(
        nodes,
        "tiny",
        [
            helper.make_tensor_value_info("landmarks", TensorProto.FLOAT, ["b", "t", 75, 3]),
            helper.make_tensor_value_info("mask", TensorProto.BOOL, ["b", "t", 75]),
            helper.make_tensor_value_info("lengths", TensorProto.INT64, ["b"]),
        ],
        [helper.make_tensor_value_info("scores", TensorProto.FLOAT, ["b", len(CLASSES)])],
        [
            numpy_helper.from_array(weights, "w"),
            numpy_helper.from_array(np.array([3], np.int64), "axis3"),
            numpy_helper.from_array(np.array([1], np.int64), "axis1"),
        ],
    )
    model = helper.make_model(graph, opset_imports=[helper.make_opsetid("", 18)])
    model.ir_version = 10
    onnx.save(model, str(path))


def _video(rng: np.random.Generator, label: str) -> LandmarkSample:
    sample = make_sample(rng, frames=6, label=label)
    sample.landmarks[:, LEFT_SHOULDER, :2] = [0.4, 0.5]
    sample.landmarks[:, RIGHT_SHOULDER, :2] = [0.6, 0.5]
    return sample


@pytest.fixture
def dataset(tmp_path: Path, rng: np.random.Generator) -> dict[str, Path]:
    """Two val videos (Python .npz and browser .json), one train and one test video."""
    data = tmp_path / "data"
    browser = tmp_path / "browser"
    browser.mkdir()
    rows = [
        ("A/sign_a/MVI_1.MOV", "sign_a", "train"),
        ("A/sign_a/MVI_2.MOV", "sign_a", "val"),
        ("A/sign_b/MVI_3.MOV", "sign_b", "val"),
        ("A/sign_c/MVI_4.MOV", "sign_c", "test"),
    ]
    manifest = tmp_path / "manifest.csv"
    with manifest.open("w", newline="", encoding="utf-8") as file:
        writer = csv.writer(file)
        writer.writerow(["video_path", "label", "split"])
        writer.writerows(rows)
    for path, label, split in rows:
        if split != "val":
            continue  # train and test files are never needed
        sample = _video(rng, label)
        save_sample(sample, (data / "landmarks" / path).with_suffix(".npz"))
        browser_sample = {
            "landmarks": sample.landmarks.tolist(),
            "mask": sample.mask.tolist(),
            "label": "",
        }
        (browser / f"{Path(path).stem}.json").write_text(json.dumps(browser_sample))
    model = tmp_path / "tiny.onnx"
    _tiny_model(model)
    return {"data": data, "browser": browser, "manifest": manifest, "model": model}


def _run(
    monkeypatch: pytest.MonkeyPatch, dataset: dict[str, Path], *extra: str
) -> tuple[int, Path]:
    output = dataset["data"] / "parity.json"
    argv = [
        "compare_browser_landmarks.py",
        "--browser",
        str(dataset["browser"]),
        "--model",
        str(dataset["model"]),
        "--manifest",
        str(dataset["manifest"]),
        "--data",
        str(dataset["data"]),
        "--output",
        str(output),
        *extra,
    ]
    monkeypatch.setattr(sys, "argv", argv)
    return _load_script().main(), output


def test_same_landmarks_agree_on_every_video(
    monkeypatch: pytest.MonkeyPatch, dataset: dict[str, Path], capsys: pytest.CaptureFixture[str]
) -> None:
    code, output = _run(monkeypatch, dataset)

    assert code == 0
    report = json.loads(output.read_text())
    assert report["summary"]["videos"] == 2
    assert report["summary"]["top1_agreement"] == 1.0
    assert report["summary"]["python_top1"] == report["summary"]["browser_top1"]
    assert report["summary"]["decision"] == "go"
    assert [video["path"] for video in report["videos"]] == [
        "A/sign_a/MVI_2.MOV",
        "A/sign_b/MVI_3.MOV",
    ]
    assert "Top-1 agreement: 100.0% of 2 videos." in capsys.readouterr().out


def test_a_missing_browser_file_is_an_error(
    monkeypatch: pytest.MonkeyPatch, dataset: dict[str, Path], capsys: pytest.CaptureFixture[str]
) -> None:
    (dataset["browser"] / "MVI_3.json").unlink()

    code, _ = _run(monkeypatch, dataset)

    assert code == 1
    assert "1 browser files are missing" in capsys.readouterr().out


def test_only_the_first_videos_are_compared(
    monkeypatch: pytest.MonkeyPatch, dataset: dict[str, Path]
) -> None:
    (dataset["browser"] / "MVI_3.json").unlink()  # not needed with --videos 1

    code, output = _run(monkeypatch, dataset, "--videos", "1")

    assert code == 0
    assert json.loads(output.read_text())["summary"]["videos"] == 1


@pytest.mark.parametrize(
    ("extra", "message"),
    [
        (["--videos", "0"], "--videos must be 1 or more"),
        (["--model", "missing.onnx"], "does not exist"),
    ],
)
def test_bad_arguments_exit_with_a_clear_error(
    monkeypatch: pytest.MonkeyPatch,
    dataset: dict[str, Path],
    capsys: pytest.CaptureFixture[str],
    extra: list[str],
    message: str,
) -> None:
    with pytest.raises(SystemExit) as exit_info:
        _run(monkeypatch, dataset, *extra)

    assert exit_info.value.code == 2
    assert message in capsys.readouterr().err
