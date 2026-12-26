import type { PracticeOutcome } from "@/lib/progress/state";

/**
 * How much more likely the top sign must be than the second one. Below this, Practice says
 * "I'm not sure". It was chosen on the validation videos (docs/web/practice-rule.md).
 */
export const MIN_MARGIN = 0.5;

/**
 * The Practice result for one recording: the same rule as `decide` in
 * src/sanket/practice_rule.py. `chosen` is the index of the sign that the learner chose.
 */
export function decide(scores: ArrayLike<number>, chosen: number): PracticeOutcome {
    if (scores.length < 2) throw new RangeError("at least 2 scores are needed");
    if (!Number.isInteger(chosen) || chosen < 0 || chosen >= scores.length) {
        throw new RangeError(`the chosen sign must be an index below ${scores.length}`);
    }
    const values = Array.from(scores);
    if (!values.every(Number.isFinite)) throw new RangeError("every score must be a number");
    const top = values.indexOf(Math.max(...values));
    const parts = values.map((score) => Math.exp(score - values[top]));
    const total = parts.reduce((sum, part) => sum + part, 0);
    const second = Math.max(...parts.filter((_, i) => i !== top));
    if ((parts[top] - second) / total < MIN_MARGIN) return "not_sure";
    return top === chosen ? "looks_like" : "does_not_look_like";
}
