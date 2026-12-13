"""Build a model from its name."""

from collections.abc import Callable

from torch import nn

from sanket.model import SignGRU
from sanket.model_stgcn import SignSTGCN
from sanket.model_tcn import SignTCN
from sanket.model_transformer import SignTransformer

# Each new model adds one line here.
MODELS: dict[str, Callable[[int, int], nn.Module]] = {
    "gru": SignGRU,
    "stgcn": SignSTGCN,
    "tcn": SignTCN,
    "transformer": SignTransformer,
}


def check_model_name(name: str) -> None:
    """Raise ``ValueError`` listing the known names if ``name`` is not registered."""
    if name not in MODELS:
        raise ValueError(f"unknown model {name!r}, known models: {sorted(MODELS)}")


def build_model(name: str, num_classes: int, hidden_size: int) -> nn.Module:
    """Build the model registered under ``name``."""
    check_model_name(name)
    return MODELS[name](num_classes, hidden_size)
