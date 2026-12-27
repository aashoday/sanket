import type { WhichSign } from "@/lib/lesson/plan";
import { shuffle, type Random } from "@/lib/lesson/random";
import { applyAnswer } from "./review";
import type { ProgressState } from "./state";
import { awardXp } from "./xp";

/** A review ("Signs to look at again") asks at most this many signs. It stays short. */
export const REVIEW_SIZE = 5;

/** A question shows the right word and up to this many other words. */
const OTHER_WORDS = 3;

/**
 * The questions of a short review: a "Which sign is this?" for each of the first `size` due signs.
 * `due` comes from `dueSigns`, most overdue first. `course` has the slugs of every sign that can be
 * shown; a due sign that is not in it (the course changed) is left out. The other words come from
 * the whole course, in a random order.
 */
export function planReview(
    due: readonly string[],
    course: readonly string[],
    random: Random,
    size: number = REVIEW_SIZE,
): WhichSign[] {
    return due
        .filter((slug) => course.includes(slug))
        .slice(0, Math.max(0, size))
        .map((sign) => {
            const others = shuffle(
                course.filter((slug) => slug !== sign),
                random,
            ).slice(0, OTHER_WORDS);
            return { kind: "which-sign", sign, options: shuffle([sign, ...others], random) };
        });
}

/**
 * Saves one answer of a review. It is pure. The sign moves in its review box (`applyAnswer`), and
 * the learner gets the XP for reviewing a sign, also for a wrong answer: nothing is taken away.
 */
export function answerReview(
    state: ProgressState,
    sign: string,
    correct: boolean,
    day: string,
): { state: ProgressState; earned: number } {
    return awardXp(applyAnswer(state, sign, correct, day), { type: "review" }, day);
}
