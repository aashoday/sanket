import json
from pathlib import Path

import pytest

from sanket.comparison import ModelSummary, format_table, load_summaries, select_model, tied_models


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
        "mean": {"top1": 0.9, "top5": 0.95, "macro_f1": 0.85, "seconds_per_epoch": 2.0},
        "std": {"top1": 0.01, "top5": 0.01, "macro_f1": 0.01, "seconds_per_epoch": 0.5},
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


def _model(
    name: str, top1: float, std: float, parameters: int, *, top5: float = 0.5
) -> ModelSummary:
    mean = {"top1": top1, "top5": top5, "macro_f1": 0.25, "seconds_per_epoch": 2.5}
    spread = {"top1": std, "top5": 0.25, "macro_f1": 0.5, "seconds_per_epoch": 1.0}
    return ModelSummary(name, parameters, {}, "abc", mean, spread)


def test_best_model_wins_when_nobody_is_close() -> None:
    # threshold = 0.75 - 0.125 = 0.625, and 0.5 is below it
    models = [_model("gru", 0.75, 0.125, 300), _model("tcn", 0.5, 0.1, 100)]

    assert [m.model for m in tied_models(models)] == ["gru"]
    assert select_model(models).model == "gru"


def test_tie_goes_to_the_fewest_parameters() -> None:
    # threshold 0.625, tcn has 0.65, so it is tied and it is smaller
    models = [_model("gru", 0.75, 0.125, 300), _model("tcn", 0.65, 0.1, 100)]

    assert [m.model for m in tied_models(models)] == ["gru", "tcn"]
    assert select_model(models).model == "tcn"


def test_exactly_one_std_below_is_a_tie() -> None:
    # 0.75 - 0.125 = 0.625 exactly
    models = [_model("gru", 0.75, 0.125, 300), _model("tcn", 0.625, 0.1, 100)]

    assert select_model(models).model == "tcn"


def test_equal_parameters_go_to_the_higher_top1() -> None:
    models = [_model("a", 0.7, 0.125, 100), _model("b", 0.75, 0.125, 100)]

    assert select_model(models).model == "b"


def test_table_row_format() -> None:
    table = format_table([_model("gru", 0.75, 0.125, 171570)])

    assert table.splitlines()[2] == (
        "| gru | 171,570 | 0.750 ± 0.125 | 0.500 ± 0.250 | 0.250 ± 0.500 | 2.5 |"
    )


def test_missing_metric_is_refused(tmp_path: Path) -> None:
    _write(tmp_path, "gru")
    path = tmp_path / "gru-summary.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    del data["mean"]["top5"]
    path.write_text(json.dumps(data), encoding="utf-8")

    with pytest.raises(ValueError, match="top5"):
        load_summaries(tmp_path)
