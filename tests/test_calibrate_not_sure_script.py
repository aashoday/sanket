"""Run scripts/calibrate_not_sure.py on synthetic videos and a tiny ONNX model."""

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
from sanket.landmarks import LEFT_SHOULDER, RIGHT_SHOULDER
from sanket.practice_rule import Rule, decide

onnx = pytest.importorskip("onnx")
pytest.importorskip("onnxruntime")

CLASSES = ["sign_a", "sign_b", "sign_c"]
SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "calibrate_not_sure.py"


def _load_script() -> ModuleType:
    spec = importlib.util.spec_from_file_location("calibrate_not_sure_script", SCRIPT)
    assert spec is not None
    assert spec.loader is not None
    script = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(script)
    return script


def _tiny_model(path: Path, scale: float = 0.01) -> None:
    """An ONNX model with the real inputs and output: scores = mean of masked points @ w.

    With small weights the scores are close, so the model is never very sure. With large
    weights it is very sure, also when it is wrong.
    """
    from onnx import TensorProto, helper, numpy_helper

    weights = np.random.default_rng(0).normal(scale=scale, size=(225, len(CLASSES)))
    weights = weights.astype(np.float32)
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


@pytest.fixture
def dataset(tmp_path: Path, rng: np.random.Generator) -> dict[str, Path]:
    """Six val videos, one train and one test video. Only val videos have landmarks."""
    data = tmp_path / "data"
    rows = [("A/sign_a/MVI_0.MOV", "sign_a", "train"), ("A/sign_c/MVI_9.MOV", "sign_c", "test")]
    rows += [(f"A/{CLASSES[i % 3]}/MVI_{i + 1}.MOV", CLASSES[i % 3], "val") for i in range(6)]
    manifest = tmp_path / "manifest.csv"
    with manifest.open("w", newline="", encoding="utf-8") as file:
        writer = csv.writer(file)
        writer.writerow(["video_path", "label", "split"])
        writer.writerows(rows)
    for path, label, split in rows:
        if split != "val":
            continue  # train and test files are never needed
        sample = make_sample(rng, frames=12, label=label)
        sample.landmarks[:, LEFT_SHOULDER, :2] = [0.4, 0.5]
        sample.landmarks[:, RIGHT_SHOULDER, :2] = [0.6, 0.5]
        sample.mask[:, [LEFT_SHOULDER, RIGHT_SHOULDER]] = True
        save_sample(sample, (data / "landmarks" / path).with_suffix(".npz"))
    model = tmp_path / "tiny.onnx"
    _tiny_model(model)
    return {"data": data, "manifest": manifest, "model": model, "tmp": tmp_path}


def _run(monkeypatch: pytest.MonkeyPatch, dataset: dict[str, Path], *extra: str) -> int:
    argv = [
        "calibrate_not_sure.py",
        "--model",
        str(dataset["model"]),
        "--manifest",
        str(dataset["manifest"]),
        "--data",
        str(dataset["data"]),
        "--output",
        str(dataset["tmp"] / "rule.json"),
        "--golden",
        str(dataset["tmp"] / "golden.json"),
        *extra,
    ]
    monkeypatch.setattr(sys, "argv", argv)
    return int(_load_script().main())


def test_the_script_chooses_a_passing_rule_and_writes_a_golden_file(
    monkeypatch: pytest.MonkeyPatch, dataset: dict[str, Path], capsys: pytest.CaptureFixture[str]
) -> None:
    code = _run(monkeypatch, dataset)

    assert code == 0
    result = json.loads((dataset["tmp"] / "rule.json").read_text())
    assert result["videos"] == 6
    assert result["step"] == 5
    assert result["chosen"]["passes"] is True
    assert len(result["outcomes"]) == 200
    golden = json.loads((dataset["tmp"] / "golden.json").read_text())
    rule = Rule(golden["rule"]["family"], golden["rule"]["threshold"])
    assert golden["cases"]
    for case in golden["cases"]:
        assert len(case["scores"]) == len(CLASSES)
        assert decide(rule, np.array(case["scores"]), case["chosen"]) == case["expected"]
    out = capsys.readouterr().out
    assert "val: 6 videos, every 5th frame" in out
    assert "Chosen rule:" in out


@pytest.mark.parametrize(
    ("extra", "message"),
    [
        (["--step", "0"], "--step must be 1 or more"),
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


def test_when_no_rule_passes_the_numbers_are_written_but_no_golden_file(
    monkeypatch: pytest.MonkeyPatch, dataset: dict[str, Path], capsys: pytest.CaptureFixture[str]
) -> None:
    _tiny_model(dataset["model"], scale=1000.0)

    code = _run(monkeypatch, dataset)

    assert code == 1
    result = json.loads((dataset["tmp"] / "rule.json").read_text())
    assert result["chosen"] is None
    assert result["wrong_top_probabilities"]
    assert not (dataset["tmp"] / "golden.json").exists()
    out = capsys.readouterr().out
    assert "No probability rule passes. Closest:" in out
    assert "Chosen rule: none" in out
    assert "no golden file was written" in out


def test_a_file_with_another_label_than_the_manifest_stops_the_run(
    monkeypatch: pytest.MonkeyPatch,
    dataset: dict[str, Path],
    capsys: pytest.CaptureFixture[str],
    rng: np.random.Generator,
) -> None:
    sample = make_sample(rng, frames=12, label="sign_b")
    save_sample(sample, dataset["data"] / "landmarks" / "A" / "sign_a" / "MVI_1.npz")

    assert _run(monkeypatch, dataset) == 1

    assert "label mismatch for A/sign_a/MVI_1.MOV" in capsys.readouterr().out
    assert not (dataset["tmp"] / "golden.json").exists()


def test_a_validation_video_that_cannot_be_used_stops_the_run(
    monkeypatch: pytest.MonkeyPatch,
    dataset: dict[str, Path],
    capsys: pytest.CaptureFixture[str],
    rng: np.random.Generator,
) -> None:
    sample = make_sample(rng, frames=12, label="sign_b")
    sample.mask[:, [LEFT_SHOULDER, RIGHT_SHOULDER]] = False
    sample.landmarks[:, [LEFT_SHOULDER, RIGHT_SHOULDER]] = 0
    save_sample(sample, dataset["data"] / "landmarks" / "A" / "sign_b" / "MVI_2.npz")

    assert _run(monkeypatch, dataset) == 1

    out = capsys.readouterr().out
    assert "1 validation videos cannot be used" in out
    assert "A/sign_b/MVI_2.MOV" in out
    assert not (dataset["tmp"] / "rule.json").exists()
    assert not (dataset["tmp"] / "golden.json").exists()
