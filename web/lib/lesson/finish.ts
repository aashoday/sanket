import type { Unit } from "@/lib/content/schema";
import { awardBadges, type Badge } from "@/lib/progress/badges";
import { applyAnswer } from "@/lib/progress/review";
import type { ProgressState } from "@/lib/progress/state";
import { awardXp } from "@/lib/progress/xp";
import { UNITS, type OutlineLesson, type OutlineUnit } from "@/lib/course-outline";
import { isDone } from "@/lib/learn-summary";

import type { LessonResult } from "./run";

/** What one lesson gave. Every number is the difference between the old and the new progress. */
export type LessonEarned = {
    xp: number;
    /** The signs that the learner did not know before, in the order of the lesson. */
    newSigns: string[];
    badges: Badge[];
};

const knows = (state: ProgressState, sign: string) =>
    Object.hasOwn(state.signs, sign) && state.signs[sign].correct > 0;

/**
 * Writes a finished lesson to the progress. It is pure: it returns a new state and what the lesson
 * gave. `day` is the local day. A learner can repeat a lesson and gets the XP again.
 *
 * A sign that was right at least once counts as right. A sign that was missed goes back to the first
 * review box. A sign can be both, and then it is learned but comes up for review soon.
 */
export function finishLesson(
    state: ProgressState,
    result: LessonResult,
    day: string,
    units: readonly Unit[] = UNITS,
): { state: ProgressState; earned: LessonEarned } {
    let next = state;
    for (const { outcome } of result.exercises) {
        const event = { type: "exercise", firstTimeRight: outcome === "right" } as const;
        next = awardXp(next, event, day).state;
    }
    next = awardXp(next, { type: "lesson_complete" }, day).state;
    for (const sign of result.right) next = applyAnswer(next, sign, true, day);
    for (const sign of result.missed) next = applyAnswer(next, sign, false, day);
    if (!Object.hasOwn(next.lessons, result.lessonId)) {
        next = { ...next, lessons: { ...next.lessons, [result.lessonId]: day } };
    }
    const { state: done, earned: badges } = awardBadges(next, units, day);
    return {
        state: done,
        earned: {
            xp: done.xp - state.xp,
            newSigns: result.right.filter((sign) => !knows(state, sign)),
            badges,
        },
    };
}

/** The lesson to do after this one: the next one that is ready and not done, or null if there is none. */
export function lessonAfter(
    units: readonly OutlineUnit[],
    state: ProgressState,
    lessonId: string,
): OutlineLesson | null {
    const lessons = units.flatMap((unit) => unit.lessons);
    const at = lessons.findIndex(({ id }) => id === lessonId) + 1;
    const inOrder = [...lessons.slice(at), ...lessons.slice(0, at)];
    return inOrder.find((lesson) => lesson.ready && !isDone(state, lesson)) ?? null;
}
