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

from sanket.extraction import save_sample
from sanket.landmarks import LEFT_SHOULDER, RIGHT_SHOULDER
from sanket.model_transformer import SignTransformer
from sanket.training import TrainConfig

CLASSES = ["sign_a", "sign_b", "sign_c"]
SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "frame_rate_study.py"


def _load_script() -> ModuleType:
    spec = importlib.util.spec_from_file_location("frame_rate_study_script", SCRIPT)
    assert spec is not None
    assert spec.loader is not None
    script = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(script)
    return script


@pytest.fixture
def run_script(
    rng: np.random.Generator, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> Callable[..., tuple[int, Path]]:
    """Run the script on a tiny checkpoint and fake train and val videos (no test files)."""
    torch.manual_seed(0)
    model = SignTransformer(len(CLASSES), 8)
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
    data = tmp_path / "data"
    rows = ["video_path,label,split"]
    for split in ("train", "val", "test"):
        for label in CLASSES:
            path = f"{split}/{label}.mp4"
            rows.append(f"{path},{label},{split}")
            if split == "test":
                continue  # the script must never read these files
            sample = make_sample(rng, frames=31, label=label)
            sample.landmarks[:, LEFT_SHOULDER, :2] = (0.4, 0.5)
            sample.landmarks[:, RIGHT_SHOULDER, :2] = (0.6, 0.5)
            save_sample(sample, (data / "landmarks" / path).with_suffix(".npz"))
    manifest = tmp_path / "manifest.csv"
    manifest.write_text("\n".join(rows) + "\n", encoding="utf-8")
    output = tmp_path / "out" / "frame-rate.json"

    def run(*extra: str, classes: list[str] | None = None) -> tuple[int, Path]:
        if classes is not None:
            wrong = [f"val/{label}.mp4,{label},val" for label in classes]
            manifest.write_text("\n".join(["video_path,label,split", *wrong]) + "\n")
        script = _load_script()
        argv = ["frame_rate_study.py", "--checkpoint", str(checkpoint), "--data", str(data)]
        argv += ["--manifest", str(manifest), "--output", str(output)]
        monkeypatch.setattr(sys, "argv", [*argv, *extra])
        return script.main(), output

    return run


def test_script_writes_one_result_per_setting_and_the_rule(
    run_script: Callable[..., tuple[int, Path]], capsys: pytest.CaptureFixture[str]
) -> None:
    status, output = run_script()

    assert status == 0
    report = json.loads(output.read_text(encoding="utf-8"))
    assert report["split"] == "val"
    assert report["videos"] == 3
    settings = [result["setting"] for result in report["results"]]
    assert settings[0] == "all frames"
    assert len(settings) == 9  # 5 even cuts and 4 random ones
    frames = {result["setting"]: result["mean_frames"] for result in report["results"]}
    assert frames["all frames"] == 31
    assert frames["even 1/5"] == frames["random 1/5"] == 7
    assert set(report["rule"]) == {"step", "max_drop", "even", "random"}
    printed = capsys.readouterr().out
    assert "| Setting |" in printed
    assert "rule (even 1/5)" in printed


def test_script_without_step_5_has_no_verdict(
    run_script: Callable[..., tuple[int, Path]],
) -> None:
    status, output = run_script("--steps", "1", "2")

    assert status == 0
    report = json.loads(output.read_text(encoding="utf-8"))
    assert len(report["results"]) == 3
    assert set(report["rule"]) == {"step", "max_drop"}


@pytest.mark.parametrize("steps", [("2", "3"), ("1", "0")])
def test_script_needs_the_full_rate_and_positive_steps(
    run_script: Callable[..., tuple[int, Path]], steps: tuple[str, ...]
) -> None:
    with pytest.raises(SystemExit):
        run_script("--steps", *steps)


def test_script_rejects_another_class_list(
    run_script: Callable[..., tuple[int, Path]],
) -> None:
    status, output = run_script(classes=["sign_a", "sign_x"])

    assert status == 1
    assert not output.exists()


def test_script_can_interpolate_back_to_the_full_rate(
    run_script: Callable[..., tuple[int, Path]], capsys: pytest.CaptureFixture[str]
) -> None:
    status, output = run_script("--interpolate")

    assert status == 0
    report = json.loads(output.read_text(encoding="utf-8"))
    assert report["interpolated"] is True
    frames = {result["setting"]: result["mean_frames"] for result in report["results"]}
    assert frames["even 1/5"] == 31  # frames 0 to 30, filled back
    assert all(result["interpolated"] for result in report["results"])
    assert "linear interpolation" in capsys.readouterr().out
