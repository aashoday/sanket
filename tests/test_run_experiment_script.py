"""Tests for the command-line options of scripts/run_experiment.py."""

import importlib.util
import sys
from pathlib import Path
from types import ModuleType

import pytest
import torch

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "run_experiment.py"


def _load_script() -> ModuleType:
    spec = importlib.util.spec_from_file_location("run_experiment_script", SCRIPT)
    assert spec is not None
    assert spec.loader is not None
    script = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(script)
    return script


def test_cuda_without_cuda_exits_with_clear_error(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr(torch.cuda, "is_available", lambda: False)
    monkeypatch.setattr(sys, "argv", ["run_experiment.py", "--model", "gru", "--device", "cuda"])
    with pytest.raises(SystemExit) as exit_info:
        _load_script().main()
    assert exit_info.value.code == 2
    assert "CUDA is not available" in capsys.readouterr().err


def test_max_frame_step_below_one_exits_with_clear_error(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr(
        sys, "argv", ["run_experiment.py", "--model", "gru", "--max-frame-step", "0"]
    )
    with pytest.raises(SystemExit) as exit_info:
        _load_script().main()
    assert exit_info.value.code == 2
    assert "--max-frame-step must be 1 or more" in capsys.readouterr().err
