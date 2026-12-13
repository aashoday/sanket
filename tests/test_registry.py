from dataclasses import asdict
from pathlib import Path

import pytest
import torch

from sanket.evaluation import load_checkpoint
from sanket.model import SignGRU
from sanket.model_stgcn import SignSTGCN
from sanket.model_tcn import SignTCN
from sanket.model_transformer import SignTransformer
from sanket.registry import build_model
from sanket.training import TrainConfig


def test_build_gru() -> None:
    assert isinstance(build_model("gru", num_classes=3, hidden_size=8), SignGRU)


def test_build_transformer() -> None:
    assert isinstance(build_model("transformer", num_classes=3, hidden_size=8), SignTransformer)


def test_build_stgcn() -> None:
    assert isinstance(build_model("stgcn", num_classes=3, hidden_size=8), SignSTGCN)


def test_unknown_name_lists_known_names() -> None:
    with pytest.raises(ValueError, match=r"unknown model 'nope'.*gru"):
        build_model("nope", num_classes=3, hidden_size=8)


def test_checkpoint_without_model_entry_loads_as_gru(tmp_path: Path) -> None:
    path = tmp_path / "v020.pt"
    torch.save(
        {
            "model_state": SignGRU(3, 8).state_dict(),
            "config": {"num_classes": 3, "seed": 0, "hidden_size": 8},  # no "model" entry
            "train_config": asdict(TrainConfig()),
            "classes": ["a", "b", "c"],
            "epoch": 1,
            "val_accuracy": 0.5,
        },
        path,
    )

    checkpoint = load_checkpoint(path)

    assert checkpoint.config.model == "gru"
    assert isinstance(checkpoint.model, SignGRU)


def test_build_tcn() -> None:
    assert isinstance(build_model("tcn", num_classes=3, hidden_size=8), SignTCN)
