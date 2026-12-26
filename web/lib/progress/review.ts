import { addDays } from "@/lib/progress/day";
import type { ProgressState, SignProgress } from "@/lib/progress/state";

/** Days between seeing a sign and its next review. */
const REVIEW_INTERVALS = [1, 2, 4, 7, 14] as const;

/** Moves a sign up one box when correct, or back to Box 1 when wrong. */
export function nextBox(box: number, correct: boolean): number {
    if (!correct) {
        return 1;
    }

    return Math.min(box + 1, 5);
}

/** The number of days before a sign in this box is due again. */
export function intervalDays(box: number): number {
    if (!Number.isInteger(box) || box < 1 || box > 5) {
        throw new RangeError("Review box must be an integer from 1 to 5.");
    }

    return REVIEW_INTERVALS[box - 1];
}

export type DueSign = SignProgress & {
    slug: string;
};

/**
 * Returns signs that are due for review, with the most overdue first.
 * Signs that have never been seen are not included.
 */
export function dueSigns(state: ProgressState, today: string, limit?: number): DueSign[] {
    const due: DueSign[] = [];

    for (const [slug, sign] of Object.entries(state.signs)) {
        const dueDay = addDays(sign.lastSeen, intervalDays(sign.box));

        if (dueDay <= today) {
            due.push({ slug, ...sign });
        }
    }

    due.sort((a, b) => {
        const aDueDay = addDays(a.lastSeen, intervalDays(a.box));
        const bDueDay = addDays(b.lastSeen, intervalDays(b.box));

        return aDueDay.localeCompare(bDueDay) || a.slug.localeCompare(b.slug);
    });

    return limit === undefined ? due : due.slice(0, Math.max(0, limit));
}

/**
 * Applies an answer to a sign and returns a new progress state.
 * A correct answer increases the correct count and moves the sign up
 * one box at most per day. A wrong answer resets the box to 1.
 * The lastSeen date never moves backwards.
 */
export function applyAnswer(
    state: ProgressState,
    slug: string,
    correct: boolean,
    day: string,
): ProgressState {
    const previous = state.signs[slug];
    const canMoveUp = !previous || day > previous.lastSeen;

    const updated: SignProgress = {
        firstSeen: previous?.firstSeen ?? day,
        lastSeen: previous && previous.lastSeen > day ? previous.lastSeen : day,
        correct: (previous?.correct ?? 0) + (correct ? 1 : 0),
        box: correct ? (canMoveUp ? nextBox(previous?.box ?? 1, true) : previous.box) : 1,
    };

    return {
        ...state,
        signs: {
            ...state.signs,
            [slug]: updated,
        },
    };
}
