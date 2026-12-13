"""Tests for the command-line options of scripts/evaluate_include50.py."""

import importlib.util
import json
import sys
from dataclasses import asdict
from pathlib import Path
from types import ModuleType

import numpy as np
import pytest
import torch
from helpers import make_sample

from sanket.landmarks import LandmarkSample
from sanket.model import SignGRU
from sanket.training import TrainConfig

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "evaluate_include50.py"
CLASSES = ["sign_a", "sign_b", "sign_c"]


def _load_script() -> ModuleType:
    spec = importlib.util.spec_from_file_location("evaluate_include50_script", SCRIPT)
    assert spec is not None
    assert spec.loader is not None
    script = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(script)
    return script


def _write_checkpoint(path: Path) -> None:
    torch.save(
        {
            "model_state": SignGRU(len(CLASSES), 8).state_dict(),
            "config": {"num_classes": len(CLASSES), "seed": 0, "hidden_size": 8},
            "train_config": asdict(TrainConfig()),
            "classes": CLASSES,
            "epoch": 1,
            "val_accuracy": 0.5,
        },
        path,
    )


def _write_manifest(path: Path) -> None:
    rows = ["video_path,label,split"]
    rows += [
        f"{split}/{label}.mp4,{label},{split}"
        for split in ("train", "val", "test")
        for label in CLASSES
    ]
    path.write_text("\n".join(rows) + "\n", encoding="utf-8")


def test_manifest_option_reads_the_given_manifest(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    checkpoint, manifest, output = tmp_path / "seed0.pt", tmp_path / "m.csv", tmp_path / "r.json"
    _write_checkpoint(checkpoint)
    _write_manifest(manifest)
    script = _load_script()
    rng = np.random.default_rng(0)
    loaded = []

    def fake_load_split(
        root: Path, videos: object, split: str
    ) -> tuple[list[LandmarkSample], list[str]]:
        loaded.append(split)
        return [make_sample(rng, frames=6, label=label) for label in CLASSES], []

    monkeypatch.setattr(script, "load_split", fake_load_split)
    monkeypatch.setattr(
        sys,
        "argv",
        [
            "evaluate_include50.py",
            "--data",
            str(tmp_path),
            "--checkpoint",
            str(checkpoint),
            "--manifest",
            str(manifest),
            "--split",
            "val",
            "--output",
            str(output),
        ],
    )

    assert script.main() == 0
    assert loaded == ["val"]
    report = json.loads(output.read_text(encoding="utf-8"))
    assert report["split"] == "val"
    assert report["videos"] == len(CLASSES)


def test_default_manifest_refuses_other_classes(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    checkpoint = tmp_path / "seed0.pt"
    _write_checkpoint(checkpoint)
    script = _load_script()
    monkeypatch.setattr(
        sys,
        "argv",
        ["evaluate_include50.py", "--data", str(tmp_path), "--checkpoint", str(checkpoint)],
    )

    assert script.main() == 1
    assert "differs from the manifest" in capsys.readouterr().out
