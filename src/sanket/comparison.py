"""Read the summaries of the experiment runner so that models can be compared."""

import json
from dataclasses import dataclass
from pathlib import Path

MIN_SEEDS = 3
METRICS = ("top1", "top5", "macro_f1", "seconds_per_epoch")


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
        mean = {name: float(value) for name, value in data["mean"].items()}
        std = {name: float(value) for name, value in data["std"].items()}
        for kind, values in (("mean", mean), ("std", std)):
            missing = [name for name in METRICS if name not in values]
            if missing:
                raise ValueError(f"{path.name} lacks {missing} in {kind!r}")
        return ModelSummary(
            model=data["model"],
            parameters=int(data["parameters"]),
            protocol=data["protocol"],
            manifest_sha256=data["manifest_sha256"],
            mean=mean,
            std=std,
        )
    except KeyError as error:
        raise ValueError(f"{path.name} lacks the entry {error}") from error


def tied_models(summaries: list[ModelSummary]) -> list[ModelSummary]:
    """Models whose mean val top-1 is within one standard deviation of the best model's mean."""
    best = max(summaries, key=lambda summary: summary.mean["top1"])
    threshold = best.mean["top1"] - best.std["top1"]
    return [summary for summary in summaries if summary.mean["top1"] >= threshold]


def select_model(summaries: list[ModelSummary]) -> ModelSummary:
    """Apply the selection rule.

    The model with the highest mean val top-1 is the best. Every model within one
    standard deviation of the best model's mean is a tie, and among the tied models
    the one with the fewest parameters wins. If parameters are equal, the higher
    mean top-1 wins.
    """
    tied = tied_models(summaries)
    return min(tied, key=lambda summary: (summary.parameters, -summary.mean["top1"]))


def format_table(summaries: list[ModelSummary]) -> str:
    """Markdown table with one row per model."""

    def cell(summary: ModelSummary, name: str) -> str:
        return f"{summary.mean[name]:.3f} ± {summary.std[name]:.3f}"

    lines = [
        "| model | parameters | val top-1 | val top-5 | val macro-F1 | seconds/epoch |",
        "|---|---:|---|---|---|---:|",
    ]
    lines += [
        f"| {s.model} | {s.parameters:,} | {cell(s, 'top1')} | {cell(s, 'top5')} "
        f"| {cell(s, 'macro_f1')} | {s.mean['seconds_per_epoch']:.1f} |"
        for s in summaries
    ]
    return "\n".join(lines)
