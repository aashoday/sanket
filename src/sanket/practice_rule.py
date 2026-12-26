"""The rule that turns the model's scores into one Practice result (issue #192).

Practice checks one chosen sign and shows one of three results: "Looks like", "Does not
look like" or "I'm not sure". A rule has a family and a threshold. The family says how sure
the model is:

- ``probability``: the probability of the top sign;
- ``margin``: the probability of the top sign minus that of the second sign.

If the model is not sure enough (below the threshold), the result is "I'm not sure".
Otherwise it is "Looks like" when the top sign is the chosen sign, and "Does not look like"
when it is another sign.

A rule is chosen on the validation split only. This module needs only NumPy: the scores
come from the caller.
"""

from collections.abc import Sequence
from dataclasses import asdict, dataclass
from typing import Any

import numpy as np

LOOKS_LIKE = "looks_like"
DOES_NOT_LOOK_LIKE = "does_not_look_like"
NOT_SURE = "not_sure"

FAMILIES = ("probability", "margin")
THRESHOLDS = tuple(round(step / 100, 2) for step in range(100))

# Accept a rule only if at most this share of videos gives "Looks like" to a wrong sign.
# Issue #192 first wrote 1%; no rule met it, and the code owners chose 5% (option B).
MAX_FALSE_LOOKS_LIKE = 0.05


@dataclass(frozen=True)
class Rule:
    family: str
    threshold: float

    def __post_init__(self) -> None:
        if self.family not in FAMILIES:
            raise ValueError(f"family must be one of {FAMILIES}, got {self.family!r}")
        if not 0 <= self.threshold < 1:
            raise ValueError(f"threshold must be from 0 to below 1, got {self.threshold}")


def probabilities(scores: np.ndarray) -> np.ndarray:
    """Softmax over the last axis of scores (logits)."""
    scores = np.asarray(scores, dtype=np.float64)
    shifted = np.exp(scores - scores.max(axis=-1, keepdims=True))
    return np.asarray(shifted / shifted.sum(axis=-1, keepdims=True))


def confidence(probs: np.ndarray, family: str) -> np.ndarray:
    """How sure the model is, for each row of probabilities."""
    ordered = np.sort(probs, axis=-1)
    if family == "probability":
        return np.asarray(ordered[..., -1])
    if family == "margin":
        return np.asarray(ordered[..., -1] - ordered[..., -2])
    raise ValueError(f"family must be one of {FAMILIES}, got {family!r}")


def decide(rule: Rule, scores: Sequence[float] | np.ndarray, chosen: int) -> str:
    """The Practice result for one attempt: the scores of one video and the chosen sign."""
    probs = probabilities(np.asarray(scores))
    if probs.ndim != 1 or probs.size < 2:
        raise ValueError("scores must be one row of at least 2 numbers")
    if not 0 <= chosen < probs.size:
        raise ValueError(f"chosen must be a class index below {probs.size}, got {chosen}")
    if float(confidence(probs, rule.family)) < rule.threshold:
        return NOT_SURE
    return LOOKS_LIKE if int(probs.argmax()) == chosen else DOES_NOT_LOOK_LIKE


@dataclass(frozen=True)
class Outcome:
    """How one rule does on a set of videos.

    Right attempts: the chosen sign is the true sign (one per video). Wrong attempts: each
    other sign is the chosen sign (classes - 1 per video). At most one wrong attempt of a
    video, the model's top sign when it is wrong, can get "Looks like".
    """

    rule: Rule
    videos: int
    right_looks_like: float
    right_not_sure: float
    right_does_not_look_like: float
    wrong_videos_looks_like: int
    """Videos in which a wrong chosen sign gets "Looks like"."""
    wrong_pairs_looks_like: float
    wrong_pairs_not_sure: float

    @property
    def wrong_videos_share(self) -> float:
        return self.wrong_videos_looks_like / self.videos

    @property
    def passes(self) -> bool:
        return self.wrong_videos_looks_like <= MAX_FALSE_LOOKS_LIKE * self.videos + 1e-9


def evaluate_rule(rule: Rule, scores: np.ndarray, targets: np.ndarray) -> Outcome:
    """Apply a rule to every right and wrong attempt of the videos."""
    scores = np.asarray(scores, dtype=np.float64)
    targets = np.asarray(targets)
    if scores.ndim != 2 or scores.shape[1] < 2 or len(scores) == 0:
        raise ValueError("scores must be videos x classes, with at least 1 video and 2 classes")
    if targets.shape != (len(scores),):
        raise ValueError(f"targets must have {len(scores)} values, got {targets.shape}")
    count, classes = scores.shape
    probs = probabilities(scores)
    sure = confidence(probs, rule.family) >= rule.threshold
    top_is_true = probs.argmax(axis=1) == targets
    false_accepts = int((sure & ~top_is_true).sum())
    wrong_pairs = count * (classes - 1)
    return Outcome(
        rule=rule,
        videos=count,
        right_looks_like=float((sure & top_is_true).mean()),
        right_not_sure=float((~sure).mean()),
        right_does_not_look_like=float((sure & ~top_is_true).mean()),
        wrong_videos_looks_like=false_accepts,
        wrong_pairs_looks_like=false_accepts / wrong_pairs,
        wrong_pairs_not_sure=float((~sure).sum()) * (classes - 1) / wrong_pairs,
    )


def evaluate_all(
    scores: np.ndarray, targets: np.ndarray, thresholds: Sequence[float] = THRESHOLDS
) -> list[Outcome]:
    """Every family with every threshold."""
    return [
        evaluate_rule(Rule(family, threshold), scores, targets)
        for family in FAMILIES
        for threshold in thresholds
    ]


def choose(outcomes: Sequence[Outcome]) -> Outcome:
    """The passing rule that gives "Looks like" to the most right attempts.

    On a tie, the simpler family (``probability`` before ``margin``) wins, then the higher
    threshold, which says "Looks like" to fewer wrong signs.
    """
    passing = [outcome for outcome in outcomes if outcome.passes]
    if not passing:
        raise ValueError("no rule passes: every threshold gives too many wrong 'Looks like'")
    return min(
        passing,
        key=lambda o: (
            -o.right_looks_like,
            FAMILIES.index(o.rule.family),
            -o.rule.threshold,
        ),
    )


def as_dict(outcome: Outcome) -> dict[str, object]:
    """One outcome as a JSON-ready dictionary."""
    return {
        **asdict(outcome),
        "wrong_videos_share": outcome.wrong_videos_share,
        "passes": outcome.passes,
    }


def golden_cases(
    rule: Rule,
    scores: np.ndarray,
    targets: np.ndarray,
    names: Sequence[str],
    per_result: int = 3,
    decimals: int = 5,
) -> list[dict[str, Any]]:
    """Test cases for the TypeScript port of the rule.

    For each video in order, the true sign and one wrong sign (the top sign if it is
    wrong, else the second) are tried, until each result has ``per_result`` cases or the
    videos run out. The scores are rounded, and the expected result is computed from the
    rounded scores. Cases within 1e-4 of the threshold are left out, so that small
    differences in floating point cannot change them.
    """
    cases: list[dict[str, Any]] = []
    found = {LOOKS_LIKE: 0, DOES_NOT_LOOK_LIKE: 0, NOT_SURE: 0}
    for row, target, name in zip(scores, targets, names, strict=True):
        rounded = np.round(np.asarray(row, dtype=np.float64), decimals)
        probs = probabilities(rounded)
        if abs(float(confidence(probs, rule.family)) - rule.threshold) < 1e-4:
            continue
        order = np.argsort(-probs, kind="stable")
        wrong = int(order[0]) if int(order[0]) != int(target) else int(order[1])
        for chosen in (int(target), wrong):
            expected = decide(rule, rounded, chosen)
            if found[expected] >= per_result:
                continue
            found[expected] += 1
            cases.append(
                {
                    "video": name,
                    "chosen": chosen,
                    "scores": [float(value) for value in rounded],
                    "expected": expected,
                }
            )
        if all(value >= per_result for value in found.values()):
            break
    return cases
