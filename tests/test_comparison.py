import json
from pathlib import Path

import pytest

from sanket.comparison import load_summaries


def _write(
    directory: Path,
    model: str,
    *,
    seeds: int = 3,
    hidden_size: int = 128,
    learning_rate: float = 1e-3,
    sha: str = "abc",
) -> None:
    summary = {
        "model": model,
        "parameters": 100,
        "protocol": {
            "epochs": 50,
            "batch_size": 16,
            "learning_rate": learning_rate,
            "hidden_size": hidden_size,
            "seeds": list(range(seeds)),
        },
        "manifest_sha256": sha,
        "classes": 50,
        "seeds": [{"seed": index} for index in range(seeds)],
        "mean": {"top1": 0.9},
        "std": {"top1": 0.01},
    }
    (directory / f"{model}-summary.json").write_text(json.dumps(summary), encoding="utf-8")


def test_loads_summaries_in_file_name_order(tmp_path: Path) -> None:
    _write(tmp_path, "tcn")
    _write(tmp_path, "gru")

    summaries = load_summaries(tmp_path)

    assert [summary.model for summary in summaries] == ["gru", "tcn"]
    assert summaries[0].mean["top1"] == pytest.approx(0.9)
    assert summaries[0].parameters == 100


def test_no_summary_files_are_refused(tmp_path: Path) -> None:
    with pytest.raises(ValueError, match="no "):
        load_summaries(tmp_path)


def test_fewer_than_three_seeds_are_refused(tmp_path: Path) -> None:
    _write(tmp_path, "gru", seeds=2)

    with pytest.raises(ValueError, match="seeds"):
        load_summaries(tmp_path)


def test_different_protocol_is_refused(tmp_path: Path) -> None:
    _write(tmp_path, "gru")
    _write(tmp_path, "tcn", hidden_size=64)

    with pytest.raises(ValueError, match="protocol"):
        load_summaries(tmp_path)


def test_different_learning_rate_is_allowed(tmp_path: Path) -> None:
    _write(tmp_path, "gru")
    _write(tmp_path, "tcn", learning_rate=1e-2)

    assert len(load_summaries(tmp_path)) == 2


def test_different_manifest_is_refused(tmp_path: Path) -> None:
    _write(tmp_path, "gru")
    _write(tmp_path, "tcn", sha="other")

    with pytest.raises(ValueError, match="manifest"):
        load_summaries(tmp_path)
