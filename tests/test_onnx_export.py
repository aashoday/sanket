"""Tests for the ONNX export, with a tiny random model, so no checkpoint is needed."""

import copy
import importlib.util
import json
import sys
from collections.abc import Callable
from dataclasses import asdict
from pathlib import Path
from types import ModuleType

import numpy as np
import pytest
import torch
from helpers import make_sample

from sanket.landmarks import LandmarkSample
from sanket.model_transformer import SignTransformer
from sanket.onnx_export import (
    compare,
    export_onnx,
    golden_vectors,
    onnx_scores,
    onnx_session,
    torch_scores,
)
from sanket.training import TrainConfig

onnx = pytest.importorskip("onnx")
pytest.importorskip("onnxruntime")
pytest.importorskip("onnxscript")

CLASSES = ["sign_a", "sign_b", "sign_c"]
SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "export_onnx.py"


@pytest.fixture(scope="module")
def model() -> SignTransformer:
    torch.manual_seed(0)
    return SignTransformer(len(CLASSES), 8).eval()


@pytest.fixture(scope="module")
def exported(model: SignTransformer, tmp_path_factory: pytest.TempPathFactory) -> Path:
    path = tmp_path_factory.mktemp("onnx") / "model.onnx"
    export_onnx(model, path)
    return path


def _samples(rng: np.random.Generator, lengths: list[int]) -> list[LandmarkSample]:
    return [
        make_sample(rng, frames=frames, label=CLASSES[i % len(CLASSES)])
        for i, frames in enumerate(lengths)
    ]


def test_export_writes_one_file_with_named_dynamic_axes(exported: Path) -> None:
    proto = onnx.load(str(exported))
    shapes = {
        value.name: [dim.dim_param or dim.dim_value for dim in value.type.tensor_type.shape.dim]
        for value in [*proto.graph.input, *proto.graph.output]
    }
    assert shapes == {
        "landmarks": ["batch", "frames", 75, 3],
        "mask": ["batch", "frames", 75],
        "lengths": ["batch"],
        "scores": ["batch", len(CLASSES)],
    }
    assert sorted(path.name for path in exported.parent.iterdir()) == ["model.onnx"]


def test_onnx_matches_pytorch_on_a_padded_batch(model: SignTransformer, exported: Path) -> None:
    rng = np.random.default_rng(1)
    samples = _samples(rng, [9, 2, 30])
    inputs = {
        "landmarks": np.zeros((3, 30, 75, 3), dtype=np.float32),
        "mask": np.zeros((3, 30, 75), dtype=np.bool_),
        "lengths": np.array([9, 2, 30], dtype=np.int64),
    }
    for row, sample in enumerate(samples):
        inputs["landmarks"][row, : len(sample.landmarks)] = sample.landmarks
        inputs["mask"][row, : len(sample.mask)] = sample.mask

    expected = torch_scores(model, inputs)
    actual = onnx_scores(onnx_session(exported), inputs)

    assert actual.shape == (3, len(CLASSES))
    np.testing.assert_allclose(actual, expected, atol=1e-5)


def test_compare_reports_agreement(model: SignTransformer, exported: Path) -> None:
    rng = np.random.default_rng(2)
    result = compare(model, onnx_session(exported), _samples(rng, [1, 5, 17, 40]), CLASSES)

    assert result.videos == 4
    assert result.max_abs_diff < 1e-5
    assert result.top1_agreement == 1.0


def test_compare_needs_samples(model: SignTransformer, exported: Path) -> None:
    with pytest.raises(ValueError, match="empty"):
        compare(model, onnx_session(exported), [], CLASSES)


def test_compare_rejects_scores_that_are_not_finite(model: SignTransformer, exported: Path) -> None:
    broken = copy.deepcopy(model)
    with torch.no_grad():
        for parameter in broken.parameters():
            parameter.fill_(float("nan"))
    rng = np.random.default_rng(5)

    with pytest.raises(ValueError, match="finite"):
        compare(broken, onnx_session(exported), _samples(rng, [6]), CLASSES)


def test_golden_vectors_are_exact_for_the_cut_input(model: SignTransformer) -> None:
    rng = np.random.default_rng(3)
    golden = golden_vectors(model, _samples(rng, [4, 20]), CLASSES, max_frames=6)
    golden = json.loads(json.dumps(golden))

    assert golden["classes"] == CLASSES
    assert [vector["frames"] for vector in golden["vectors"]] == [4, 6]
    for vector in golden["vectors"]:
        frames = vector["frames"]
        inputs = {
            "landmarks": np.array([vector["landmarks"]], dtype=np.float32),
            "mask": np.array([vector["mask"]], dtype=np.bool_),
            "lengths": np.array([frames], dtype=np.int64),
        }
        assert inputs["landmarks"].shape == (1, frames, 75, 3)
        scores = torch_scores(model, inputs)[0]
        np.testing.assert_allclose(scores, vector["scores"], atol=1e-5)
        assert vector["top1"] == CLASSES[int(scores.argmax())]


def _load_script() -> ModuleType:
    spec = importlib.util.spec_from_file_location("export_onnx_script", SCRIPT)
    assert spec is not None
    assert spec.loader is not None
    script = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(script)
    return script


@pytest.fixture
def run_script(
    model: SignTransformer, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> Callable[..., tuple[int, list[str]]]:
    """Run the script on a tiny checkpoint, with ``val_videos`` fake val videos."""
    checkpoint = tmp_path / "seed0.pt"
    torch.save(
        {
            "model_state": model.state_dict(),
            "config": {"num_classes": 3, "seed": 0, "hidden_size": 8, "model": "transformer"},
            "train_config": asdict(TrainConfig()),
            "classes": CLASSES,
            "epoch": 1,
            "val_accuracy": 0.5,
        },
        checkpoint,
    )
    manifest = tmp_path / "manifest.csv"
    rows = ["video_path,label,split"]
    rows += [f"{s}/{c}.mp4,{c},{s}" for s in ("train", "val", "test") for c in CLASSES]
    manifest.write_text("\n".join(rows) + "\n", encoding="utf-8")

    def run(*extra: str, val_videos: int = 6) -> tuple[int, list[str]]:
        script = _load_script()
        rng = np.random.default_rng(4)
        loaded: list[str] = []

        def fake_load_split(
            root: Path, videos: object, split: str
        ) -> tuple[list[LandmarkSample], list[str]]:
            loaded.append(split)
            return _samples(rng, [3, 8, 15, 22, 30, 41][:val_videos]), []

        monkeypatch.setattr(script, "load_split", fake_load_split)
        argv = ["export_onnx.py", "--checkpoint", str(checkpoint)]
        argv += ["--output", str(tmp_path / "model.onnx"), "--manifest", str(manifest)]
        monkeypatch.setattr(sys, "argv", [*argv, *extra])
        return script.main(), loaded

    return run


def test_script_exports_compares_and_writes_golden(
    run_script: Callable[..., tuple[int, list[str]]], tmp_path: Path
) -> None:
    golden = tmp_path / "golden.json"

    status, loaded = run_script("--compare", "4", "--golden", str(golden))

    assert status == 0
    assert loaded == ["val"]
    assert (tmp_path / "model.onnx").is_file()
    vectors = json.loads(golden.read_text(encoding="utf-8"))["vectors"]
    assert len(vectors) == 5
    assert max(vector["frames"] for vector in vectors) == 12


def test_script_rejects_a_negative_compare_count(
    run_script: Callable[..., tuple[int, list[str]]],
) -> None:
    with pytest.raises(SystemExit):
        run_script("--compare", "-1")


@pytest.mark.parametrize("extra", [("--compare", "5"), ("--golden", "golden.json")])
def test_script_needs_enough_val_videos_before_writing(
    run_script: Callable[..., tuple[int, list[str]]], tmp_path: Path, extra: tuple[str, ...]
) -> None:
    status, _ = run_script(*extra, val_videos=4)

    assert status == 1
    assert not (tmp_path / "model.onnx").exists()
