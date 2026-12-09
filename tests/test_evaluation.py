import json
from pathlib import Path

import numpy as np
import pytest
import torch

from sanket.config import Config
from sanket.evaluation import (
    Checkpoint,
    evaluate,
    load_checkpoint,
    make_report,
    write_report,
)
from sanket.landmarks import LandmarkSample
from sanket.model import SignGRU
from sanket.training import TrainConfig, train

CLASSES = [f"sign_{i}" for i in range(3)]
CPU = torch.device("cpu")


def test_loaded_checkpoint_gives_the_validation_accuracy_that_training_saved(
    tmp_path: Path, batch: list[LandmarkSample]
) -> None:
    config = Config(num_classes=3, seed=0, hidden_size=8)
    train_config = TrainConfig(epochs=5, batch_size=3, learning_rate=1e-2)
    path = tmp_path / "best.pt"
    result = train(config, train_config, batch, batch, CLASSES, path)

    checkpoint = load_checkpoint(path)
    evaluation = evaluate(checkpoint.model, batch, checkpoint.classes, 3, CPU)

    assert checkpoint.classes == CLASSES
    assert checkpoint.config == config
    assert checkpoint.train_config == train_config
    assert checkpoint.epoch == result.best_epoch
    assert evaluation.metrics.top1 == pytest.approx(checkpoint.val_accuracy)


def test_checkpoint_with_a_missing_entry_raises(tmp_path: Path) -> None:
    path = tmp_path / "bad.pt"
    torch.save({"model_state": {}}, path)

    with pytest.raises(ValueError, match="lacks"):
        load_checkpoint(path)


def test_missing_checkpoint_file_raises(tmp_path: Path) -> None:
    with pytest.raises(FileNotFoundError):
        load_checkpoint(tmp_path / "none.pt")


def test_evaluation_does_not_depend_on_the_batch_size(batch: list[LandmarkSample]) -> None:
    torch.manual_seed(0)
    model = SignGRU(num_classes=3, hidden_size=8)

    together = evaluate(model, batch, CLASSES, 3, CPU)
    one_by_one = evaluate(model, batch, CLASSES, 1, CPU)

    assert together.support.tolist() == [1, 1, 1]
    assert together.metrics.top1 == one_by_one.metrics.top1
    assert together.metrics.macro_f1 == pytest.approx(one_by_one.metrics.macro_f1)
    np.testing.assert_allclose(
        together.metrics.per_class_accuracy, one_by_one.metrics.per_class_accuracy
    )


def test_evaluate_rejects_no_samples() -> None:
    model = SignGRU(num_classes=3, hidden_size=8)

    with pytest.raises(ValueError, match="samples"):
        evaluate(model, [], CLASSES, 3, CPU)


def test_report_is_valid_json_and_marks_a_class_without_videos(
    tmp_path: Path, batch: list[LandmarkSample]
) -> None:
    classes = [*CLASSES, "sign_3"]
    torch.manual_seed(0)
    config = Config(num_classes=4, hidden_size=8)
    checkpoint = Checkpoint(
        SignGRU(4, 8), classes, config, TrainConfig(epochs=1), epoch=1, val_accuracy=0.5
    )
    evaluation = evaluate(checkpoint.model, batch, classes, 3, CPU)

    report = make_report(evaluation, checkpoint, "test")
    path = tmp_path / "results" / "test.json"
    write_report(report, path)
    loaded = json.loads(path.read_text(encoding="utf-8"))

    assert loaded["split"] == "test"
    assert loaded["videos"] == 3
    assert loaded["per_class"][3] == {"label": "sign_3", "videos": 0, "accuracy": None}
    assert loaded["checkpoint"]["epoch"] == 1
    assert loaded["checkpoint"]["config"] == {
        "num_classes": 4,
        "seed": 0,
        "hidden_size": 8,
        "model": "gru",
    }
    assert 0.0 <= loaded["top1"] <= 1.0
