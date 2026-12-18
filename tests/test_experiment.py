import json
import math
from pathlib import Path

import numpy as np
import pytest
from helpers import make_sample

from sanket.evaluation import load_checkpoint
from sanket.experiment import (
    BATCH_SIZE,
    EPOCHS,
    LEARNING_RATES,
    ExperimentProtocol,
    SeedResult,
    mean_and_std,
    run_experiment,
    run_name,
    run_seed,
    sha256_file,
    summarize,
)
from sanket.landmarks import LandmarkSample
from sanket.registry import build_model

CLASSES = [f"sign_{i}" for i in range(4)]
PROTOCOL = ExperimentProtocol(
    epochs=2, batch_size=4, learning_rate=1e-2, hidden_size=16, seeds=(0, 1)
)


def test_mean_and_std_of_three_values() -> None:
    # mean 0.9, squared distances 0.01 + 0 + 0.01 = 0.02, so std = sqrt(0.02 / 2) = 0.1
    mean, std = mean_and_std([0.8, 0.9, 1.0])

    assert mean == pytest.approx(0.9)
    assert std == pytest.approx(0.1)


def test_std_divides_by_n_minus_one() -> None:
    # mean 2.5, squared distances 2.25 + 0.25 + 0.25 + 2.25 = 5, so std = sqrt(5 / 3)
    mean, std = mean_and_std([1.0, 2.0, 3.0, 4.0])

    assert mean == pytest.approx(2.5)
    assert std == pytest.approx(math.sqrt(5 / 3))


def test_one_value_has_no_std() -> None:
    mean, std = mean_and_std([0.7])

    assert mean == pytest.approx(0.7)
    assert std is None


def test_empty_values_raise() -> None:
    with pytest.raises(ValueError, match="empty"):
        mean_and_std([])


def _samples(rng: np.random.Generator, per_class: int) -> list[LandmarkSample]:
    return [make_sample(rng, frames=6, label=label) for label in CLASSES for _ in range(per_class)]


def test_default_protocol_is_the_shared_budget() -> None:
    # Changing these numbers changes every model's result: it needs a team decision (#85).
    assert (EPOCHS, BATCH_SIZE, LEARNING_RATES) == (200, 16, (1e-3, 3e-4))

    protocol = ExperimentProtocol()

    assert (protocol.epochs, protocol.batch_size) == (EPOCHS, BATCH_SIZE)
    assert protocol.learning_rate in LEARNING_RATES


@pytest.mark.parametrize("seeds", [(), (1, 1)])
def test_seeds_must_be_distinct_and_not_empty(seeds: tuple[int, ...]) -> None:
    with pytest.raises(ValueError, match="seeds"):
        ExperimentProtocol(seeds=seeds)


def test_run_seed_saves_checkpoint_and_scores_val(tmp_path: Path, rng: np.random.Generator) -> None:
    result = run_seed("gru", 3, PROTOCOL, _samples(rng, 2), _samples(rng, 1), CLASSES, tmp_path)

    checkpoint = tmp_path / "gru" / "seed3.pt"
    assert checkpoint.is_file()
    saved = load_checkpoint(checkpoint)
    assert saved.config.seed == 3
    assert result.seed == 3
    assert 1 <= result.best_epoch <= PROTOCOL.epochs
    assert result.top1 == pytest.approx(saved.val_accuracy)
    for value in (result.top1, result.top5, result.macro_f1):
        assert 0.0 <= value <= 1.0
    assert result.seconds_per_epoch > 0


def test_run_name_adds_the_augmentation_only_when_it_is_on() -> None:
    assert run_name("transformer", ExperimentProtocol()) == "transformer"
    augmented = ExperimentProtocol(max_frame_step=6)
    assert run_name("transformer", augmented) == "transformer-frame-step6"
    assert augmented.train_config.max_frame_step == 6


def test_augmented_run_has_its_own_folder(tmp_path: Path, rng: np.random.Generator) -> None:
    protocol = ExperimentProtocol(
        epochs=1, batch_size=4, learning_rate=1e-2, hidden_size=16, seeds=(0,), max_frame_step=3
    )

    run_seed("gru", 0, protocol, _samples(rng, 2), _samples(rng, 1), CLASSES, tmp_path)

    assert (tmp_path / "gru-frame-step3" / "seed0.pt").is_file()
    assert not (tmp_path / "gru").exists()
    assert (
        load_checkpoint(tmp_path / "gru-frame-step3" / "seed0.pt").train_config.max_frame_step == 3
    )


def test_same_seed_gives_same_result(tmp_path: Path, rng: np.random.Generator) -> None:
    train_samples, val_samples = _samples(rng, 2), _samples(rng, 1)

    first = run_seed("gru", 0, PROTOCOL, train_samples, val_samples, CLASSES, tmp_path / "a")
    second = run_seed("gru", 0, PROTOCOL, train_samples, val_samples, CLASSES, tmp_path / "b")

    assert (first.best_epoch, first.top1, first.macro_f1) == (
        second.best_epoch,
        second.top1,
        second.macro_f1,
    )


def test_sha256_of_known_bytes(tmp_path: Path) -> None:
    path = tmp_path / "file"
    path.write_bytes(b"abc")

    assert sha256_file(path) == "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"


def _result(seed: int, top1: float) -> SeedResult:
    return SeedResult(seed, 5, top1, 0.9, 0.5, 2.0)


def test_summary_mean_and_std() -> None:
    # top1 0.8 and 1.0: mean 0.9, std = sqrt((0.01 + 0.01) / 1)
    summary = summarize("gru", PROTOCOL, "abc", 4, 123, [_result(0, 0.8), _result(1, 1.0)])

    assert summary["mean"]["top1"] == pytest.approx(0.9)  # type: ignore[index]
    assert summary["std"]["top1"] == pytest.approx(math.sqrt(0.02))  # type: ignore[index]
    assert summary["std"]["top5"] == pytest.approx(0.0)  # type: ignore[index]
    assert [seed["seed"] for seed in summary["seeds"]] == [0, 1]  # type: ignore[attr-defined]
    assert summary["parameters"] == 123
    assert summary["manifest_sha256"] == "abc"


def test_summary_writes_the_frame_step_only_when_augmentation_is_on() -> None:
    plain = summarize("gru", PROTOCOL, "abc", 4, 123, [_result(0, 0.8)])
    augmented = ExperimentProtocol(max_frame_step=6)
    with_step = summarize("gru", augmented, "abc", 4, 123, [_result(0, 0.8)])

    assert "max_frame_step" not in plain["protocol"]  # same as summaries made before it
    assert with_step["protocol"]["max_frame_step"] == 6


def test_summary_with_one_seed_is_json_safe() -> None:
    summary = summarize("gru", PROTOCOL, "abc", 4, 123, [_result(0, 0.8)])

    assert summary["std"]["top1"] is None  # type: ignore[index]
    json.dumps(summary, allow_nan=False)


def test_test_split_is_never_loaded(
    tmp_path: Path, rng: np.random.Generator, monkeypatch: pytest.MonkeyPatch
) -> None:
    manifest = tmp_path / "manifest.csv"
    rows = ["video_path,label,split"]
    rows += [f"{s}/{c}.mp4,{c},{s}" for s in ("train", "val", "test") for c in CLASSES]
    manifest.write_text("\n".join(rows) + "\n", encoding="utf-8")
    loaded = []

    def fake_load_split(
        root: Path, videos: object, split: str
    ) -> tuple[list[LandmarkSample], list[str]]:
        loaded.append(split)
        return _samples(rng, 2), []

    monkeypatch.setattr("sanket.experiment.load_split", fake_load_split)

    summary = run_experiment("gru", PROTOCOL, manifest, tmp_path)

    assert sorted(loaded) == ["train", "val"]
    assert summary["manifest_sha256"] == sha256_file(manifest)
    assert summary["classes"] == len(CLASSES)
    assert summary["parameters"] == sum(
        p.numel() for p in build_model("gru", len(CLASSES), PROTOCOL.hidden_size).parameters()
    )
    assert len(summary["seeds"]) == len(PROTOCOL.seeds)  # type: ignore[arg-type]
    for seed in PROTOCOL.seeds:
        assert (tmp_path / "checkpoints" / "gru" / f"seed{seed}.pt").is_file()
