"""Read the summaries of the experiment runner so that models can be compared."""

import json
from dataclasses import dataclass
from pathlib import Path

MIN_SEEDS = 3


@dataclass(frozen=True)
class ModelSummary:
    """The numbers of one ``*-summary.json`` file that the comparison uses."""

    model: str
    parameters: int
    protocol: dict[str, object]
    manifest_sha256: str
    mean: dict[str, float]
    std: dict[str, float]


def load_summaries(directory: Path) -> list[ModelSummary]:
    """Read every ``*-summary.json`` in ``directory``, in file name order.

    Raises
    ------
    ValueError
        If there is no summary, a file is incomplete, a summary has fewer than
        ``MIN_SEEDS`` seeds, or the protocol (ignoring the learning rate) or the
        manifest checksum differs between summaries.
    """
    paths = sorted(directory.glob("*-summary.json"))
    if not paths:
        raise ValueError(f"no *-summary.json files in {directory}")
    summaries = [_read(path) for path in paths]

    first = summaries[0]
    for other in summaries[1:]:
        if _fixed(other.protocol) != _fixed(first.protocol):
            raise ValueError(
                f"protocol of {other.model!r} differs from {first.model!r} "
                "(the learning rate is ignored)"
            )
        if other.manifest_sha256 != first.manifest_sha256:
            raise ValueError(f"manifest checksum of {other.model!r} differs from {first.model!r}")
    return summaries


def _fixed(protocol: dict[str, object]) -> dict[str, object]:
    return {key: value for key, value in protocol.items() if key != "learning_rate"}


def _read(path: Path) -> ModelSummary:
    data = json.loads(path.read_text(encoding="utf-8"))
    try:
        seeds = len(data["seeds"])
        if seeds < MIN_SEEDS:
            raise ValueError(f"{path.name} has {seeds} seeds, at least {MIN_SEEDS} are required")
        return ModelSummary(
            model=data["model"],
            parameters=int(data["parameters"]),
            protocol=data["protocol"],
            manifest_sha256=data["manifest_sha256"],
            mean={name: float(value) for name, value in data["mean"].items()},
            std={name: float(value) for name, value in data["std"].items()},
        )
    except KeyError as error:
        raise ValueError(f"{path.name} lacks the entry {error}") from error
