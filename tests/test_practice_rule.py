"""Tests for the "I'm not sure" rule of Practice, with small synthetic scores."""

import numpy as np
import pytest

from sanket.practice_rule import (
    DOES_NOT_LOOK_LIKE,
    LOOKS_LIKE,
    NOT_SURE,
    Rule,
    as_dict,
    choose,
    confidence,
    decide,
    evaluate_all,
    evaluate_rule,
    golden_cases,
    probabilities,
)

# Probabilities 0.7, 0.2, 0.1: top probability 0.7, margin 0.5.
SURE = np.log([0.7, 0.2, 0.1])
# Probabilities 0.4, 0.35, 0.25: top probability 0.4, margin 0.05.
UNSURE = np.log([0.4, 0.35, 0.25])


def test_probabilities_sum_to_one_for_each_row() -> None:
    probs = probabilities(np.array([[1.0, 2.0, 3.0], [0.0, 0.0, 0.0]]))

    np.testing.assert_allclose(probs.sum(axis=1), [1.0, 1.0])
    np.testing.assert_allclose(probs[1], [1 / 3] * 3)


def test_confidence_of_each_family() -> None:
    probs = probabilities(SURE)

    assert confidence(probs, "probability") == pytest.approx(0.7)
    assert confidence(probs, "margin") == pytest.approx(0.5)
    with pytest.raises(ValueError, match="family"):
        confidence(probs, "entropy")


@pytest.mark.parametrize(
    ("rule", "scores", "chosen", "expected"),
    [
        (Rule("probability", 0.6), SURE, 0, LOOKS_LIKE),
        (Rule("probability", 0.6), SURE, 1, DOES_NOT_LOOK_LIKE),
        (Rule("probability", 0.6), UNSURE, 0, NOT_SURE),
        (Rule("probability", 0.8), SURE, 0, NOT_SURE),
        (Rule("margin", 0.4), SURE, 0, LOOKS_LIKE),
        (Rule("margin", 0.4), UNSURE, 2, NOT_SURE),
        (Rule("margin", 0.0), UNSURE, 2, DOES_NOT_LOOK_LIKE),
    ],
)
def test_decide_gives_one_of_three_results(
    rule: Rule, scores: np.ndarray, chosen: int, expected: str
) -> None:
    assert decide(rule, scores, chosen) == expected


def test_bad_rules_and_attempts_are_rejected() -> None:
    with pytest.raises(ValueError, match="family"):
        Rule("entropy", 0.5)
    with pytest.raises(ValueError, match="threshold"):
        Rule("probability", 1.0)
    with pytest.raises(ValueError, match="chosen"):
        decide(Rule("probability", 0.5), SURE, 3)
    with pytest.raises(ValueError, match="one row"):
        decide(Rule("probability", 0.5), np.zeros((2, 3)), 0)


def _videos() -> tuple[np.ndarray, np.ndarray]:
    """Four videos of 3 classes: sure right, sure wrong, unsure right, unsure wrong."""
    scores = np.stack([SURE, SURE, UNSURE, UNSURE])
    targets = np.array([0, 1, 0, 2])
    return scores, targets


def test_evaluate_rule_counts_right_and_wrong_attempts() -> None:
    scores, targets = _videos()

    outcome = evaluate_rule(Rule("probability", 0.6), scores, targets)

    assert outcome.videos == 4
    assert outcome.right_looks_like == 0.25  # video 0
    assert outcome.right_does_not_look_like == 0.25  # video 1
    assert outcome.right_not_sure == 0.5  # videos 2 and 3
    assert outcome.wrong_videos_looks_like == 1  # video 1, with sign 0 chosen
    assert outcome.wrong_videos_share == 0.25
    assert outcome.wrong_pairs_looks_like == pytest.approx(1 / 8)
    assert outcome.wrong_pairs_not_sure == pytest.approx(4 / 8)
    assert not outcome.passes


def test_evaluate_rule_matches_decide_on_every_attempt() -> None:
    rng = np.random.default_rng(0)
    scores = rng.normal(scale=3, size=(30, 5))
    targets = rng.integers(0, 5, size=30)
    rule = Rule("margin", 0.3)

    outcome = evaluate_rule(rule, scores, targets)

    right = [decide(rule, s, int(t)) for s, t in zip(scores, targets, strict=True)]
    wrong = [
        decide(rule, s, chosen)
        for s, t in zip(scores, targets, strict=True)
        for chosen in range(5)
        if chosen != t
    ]
    assert outcome.right_looks_like == pytest.approx(right.count(LOOKS_LIKE) / 30)
    assert outcome.right_not_sure == pytest.approx(right.count(NOT_SURE) / 30)
    assert outcome.wrong_pairs_looks_like == pytest.approx(wrong.count(LOOKS_LIKE) / 120)
    assert outcome.wrong_pairs_not_sure == pytest.approx(wrong.count(NOT_SURE) / 120)


def test_evaluate_rule_rejects_bad_shapes() -> None:
    with pytest.raises(ValueError, match="videos x classes"):
        evaluate_rule(Rule("probability", 0.5), np.zeros(3), np.zeros(1))
    with pytest.raises(ValueError, match="targets"):
        evaluate_rule(Rule("probability", 0.5), np.zeros((2, 3)), np.zeros(3))


def test_choose_takes_the_passing_rule_with_most_right_looks_like() -> None:
    scores, targets = _videos()
    scores = np.concatenate([scores] + [np.stack([SURE])] * 16)
    targets = np.concatenate([targets, np.zeros(16, dtype=int)])

    outcomes = evaluate_all(scores, targets, thresholds=(0.0, 0.5, 0.6, 0.75))
    best = choose(outcomes)

    # Threshold 0 gives "Looks like" to a wrong sign in 2 of 20 videos (1 and 3): it fails.
    # At 0.5 and 0.6 only video 1 does (5%): both pass with the same right "Looks like",
    # so the simpler family and then the higher threshold win. At 0.75 nothing is sure.
    assert best.rule == Rule("probability", 0.6)
    assert best.passes
    assert as_dict(best)["passes"] is True


def test_choose_fails_when_no_rule_passes() -> None:
    scores, targets = _videos()

    with pytest.raises(ValueError, match="no rule passes"):
        choose(evaluate_all(scores, targets, thresholds=(0.0, 0.3)))


def test_golden_cases_cover_all_three_results() -> None:
    scores = np.stack([SURE, SURE, UNSURE, SURE, UNSURE])
    targets = np.array([0, 1, 0, 0, 2])
    rule = Rule("probability", 0.6)

    cases = golden_cases(rule, scores, targets, ["a", "b", "c", "d", "e"], per_result=1)

    assert {case["expected"] for case in cases} == {LOOKS_LIKE, DOES_NOT_LOOK_LIKE, NOT_SURE}
    for case in cases:
        assert decide(rule, np.array(case["scores"]), int(case["chosen"])) == case["expected"]


def test_golden_cases_skip_videos_at_the_threshold() -> None:
    rule = Rule("probability", 0.7)

    cases = golden_cases(rule, np.stack([SURE]), np.array([0]), ["a"])

    assert cases == []
