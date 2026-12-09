import pytest

from sanket.model import SignGRU
from sanket.registry import build_model


def test_build_gru() -> None:
    assert isinstance(build_model("gru", num_classes=3, hidden_size=8), SignGRU)


def test_unknown_name_lists_known_names() -> None:
    with pytest.raises(ValueError, match=r"unknown model 'nope'.*gru"):
        build_model("nope", num_classes=3, hidden_size=8)
