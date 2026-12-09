import dataclasses

import pytest

from sanket.config import MAX_SEED, Config


def test_defaults() -> None:
    config = Config(num_classes=4)

    assert (config.num_classes, config.seed, config.hidden_size) == (4, 0, 128)


def test_boundary_values_are_accepted() -> None:
    Config(num_classes=1, seed=0, hidden_size=1)
    Config(num_classes=1, seed=MAX_SEED)


def test_config_is_frozen() -> None:
    config = Config(num_classes=4)

    with pytest.raises(dataclasses.FrozenInstanceError):
        config.seed = 1  # type: ignore[misc]


@pytest.mark.parametrize(
    ("kwargs", "match"),
    [
        ({"num_classes": 0}, "num_classes must be at least 1"),
        ({"num_classes": -3}, "num_classes must be at least 1"),
        ({"num_classes": 4, "hidden_size": 0}, "hidden_size must be at least 1"),
        ({"num_classes": 4, "seed": -1}, "seed must be at least 0"),
        ({"num_classes": 4, "seed": MAX_SEED + 1}, "seed must be at most"),
    ],
)
def test_invalid_values(kwargs: dict[str, int], match: str) -> None:
    with pytest.raises(ValueError, match=match):
        Config(**kwargs)


@pytest.mark.parametrize(
    ("kwargs", "match"),
    [
        ({"num_classes": 4.0}, "num_classes must be an int, got float"),
        ({"num_classes": True}, "num_classes must be an int, got bool"),
        ({"num_classes": 4, "seed": "0"}, "seed must be an int, got str"),
        ({"num_classes": 4, "hidden_size": None}, "hidden_size must be an int, got NoneType"),
    ],
)
def test_invalid_types(kwargs: dict[str, object], match: str) -> None:
    with pytest.raises(TypeError, match=match):
        Config(**kwargs)  # type: ignore[arg-type]


def test_model_defaults_to_gru() -> None:
    assert Config(num_classes=4).model == "gru"


def test_unknown_model_is_rejected() -> None:
    with pytest.raises(ValueError, match=r"unknown model 'nope'.*gru"):
        Config(num_classes=4, model="nope")


def test_model_must_be_a_str() -> None:
    with pytest.raises(TypeError, match="model must be a str, got NoneType"):
        Config(num_classes=4, model=None)  # type: ignore[arg-type]
