import type { PracticeOutcome, ProgressState } from "@/lib/progress/state";

/** The XP table of docs/web/design.md ("XP rules"). */
export const XP = {
    /** A lesson exercise that the learner answered right at the first try. */
    exerciseFirstTimeRight: 2,
    /** Finishing a lesson. A lesson has 8 exercises, so a lesson gives at most 8 × 2 + 4 = 20 XP. */
    lessonComplete: 4,
    /** Reviewing one sign ("Signs to look at again"). */
    reviewSign: 1,
    practiceLooksLike: 5,
    /** "Does not look like" and "I'm not sure". The learner gets XP for practising. */
    practiceOther: 1,
} as const;

/** Practising the same sign gives XP at most this many times a day. */
export const PRACTICE_XP_LIMIT_PER_DAY = 3;

export type XpEvent =
    | { type: "exercise"; firstTimeRight: boolean }
    | { type: "lesson_complete" }
    | { type: "review" }
    | { type: "practice"; sign: string; outcome: PracticeOutcome };

/** How many times the learner practised `sign` on `day`. It is 0 if `day` is a new day. */
export function practiceCountOn(state: ProgressState, sign: string, day: string): number {
    const today = state.practiceToday;
    if (today === null || today.day !== day || !Object.hasOwn(today.counts, sign)) {
        return 0;
    }
    return today.counts[sign];
}

/**
 * The XP for one event. `practiceCount` is how many times the learner already practised this
 * sign today. It matters only for a practice event.
 */
export function xpFor(event: XpEvent, practiceCount = 0): number {
    switch (event.type) {
        case "exercise":
            return event.firstTimeRight ? XP.exerciseFirstTimeRight : 0;
        case "lesson_complete":
            return XP.lessonComplete;
        case "review":
            return XP.reviewSign;
        case "practice":
            if (practiceCount >= PRACTICE_XP_LIMIT_PER_DAY) {
                return 0;
            }
            return event.outcome === "looks_like" ? XP.practiceLooksLike : XP.practiceOther;
    }
}

/** The XP of one day. It is 0 for a day without XP. */
export function xpOn(xpByDay: Readonly<Record<string, number>>, day: string): number {
    return Object.hasOwn(xpByDay, day) ? xpByDay[day] : 0;
}

/**
 * Gives the XP of one event. `day` is the local day (see `localDay`).
 * It returns a new state and the XP earned. It does not change the old state.
 * XP only goes up. Nothing is taken away.
 */
export function awardXp(
    state: ProgressState,
    event: XpEvent,
    day: string,
): { state: ProgressState; earned: number } {
    const before = event.type === "practice" ? practiceCountOn(state, event.sign, day) : 0;
    const earned = xpFor(event, before);

    let next: ProgressState = state;
    if (event.type === "practice") {
        // On a new day, the counts of the old day are dropped.
        const counts = state.practiceToday?.day === day ? state.practiceToday.counts : {};
        const count = Math.min(before + 1, PRACTICE_XP_LIMIT_PER_DAY);
        next = { ...next, practiceToday: { day, counts: { ...counts, [event.sign]: count } } };
    }
    if (earned > 0) {
        const dayXp = xpOn(state.xpByDay, day);
        next = {
            ...next,
            xp: state.xp + earned,
            xpByDay: { ...state.xpByDay, [day]: dayXp + earned },
        };
    }
    return { state: next, earned };
}
