"""Small typed configuration for a run."""

from dataclasses import dataclass

from sanket.registry import check_model_name

MAX_SEED = 2**32 - 1


@dataclass(frozen=True)
class Config:
    """Settings that, together with the seed, describe a run.

    Parameters
    ----------
    num_classes : int
        Number of sign classes. Must be positive.
    seed : int
        Seed for :func:`sanket.seeding.seed_everything`, from 0 to 2**32 - 1.
    hidden_size : int
        Size of the GRU hidden state. Must be positive.
    model : str
        Name of the model, one of :data:`sanket.registry.MODELS`.
    """

    num_classes: int
    seed: int = 0
    hidden_size: int = 128
    model: str = "gru"

    def __post_init__(self) -> None:
        _check_int("num_classes", self.num_classes, minimum=1)
        _check_int("seed", self.seed, minimum=0, maximum=MAX_SEED)
        _check_int("hidden_size", self.hidden_size, minimum=1)

        if not isinstance(self.model, str):
            raise TypeError(f"model must be a str, got {type(self.model).__name__}")
        check_model_name(self.model)


def _check_int(name: str, value: object, minimum: int, maximum: int | None = None) -> None:
    if isinstance(value, bool) or not isinstance(value, int):
        raise TypeError(f"{name} must be an int, got {type(value).__name__}")
    if value < minimum:
        raise ValueError(f"{name} must be at least {minimum}, got {value}")
    if maximum is not None and value > maximum:
        raise ValueError(f"{name} must be at most {maximum}, got {value}")
