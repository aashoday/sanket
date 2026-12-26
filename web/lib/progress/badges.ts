import type { Unit } from "@/lib/content/schema";
import type { ProgressState } from "@/lib/progress/state";
import { streakLength } from "@/lib/progress/streak";

/** The ids of the 3 avatar views, as in `counters.viewsSeen`. */
export const AVATAR_VIEWS = ["front", "side", "signer"] as const;

/** What a badge rule can read. `units` is the course, in order. `today` is the local day. */
type BadgeInput = { state: ProgressState; units: readonly Unit[]; today: string };

export type Badge = {
    id: string;
    name: string;
    /** How to earn it, for the learner. */
    how: string;
    /** The badge is earned when `count` is at least `target`. */
    target: number;
    count: (input: BadgeInput) => number;
};

/** A sign is learned when the learner got an exercise with it right at least once. */
export function signsLearned(state: ProgressState): number {
    return Object.values(state.signs).filter((sign) => sign.correct > 0).length;
}

const lessonsDone = ({ state }: BadgeInput) => Object.keys(state.lessons).length;

/** 1 if every lesson of Unit 1 is done. It is 0 if the course has no units. */
function firstUnitDone({ state, units }: BadgeInput): number {
    const lessons = units[0]?.lessons ?? [];
    return lessons.length > 0 && lessons.every((id) => Object.hasOwn(state.lessons, id)) ? 1 : 0;
}

/** Half-speed watches of all signs together. */
const halfSpeedWatches = ({ state }: BadgeInput) =>
    Object.values(state.counters.halfSpeedWatches).reduce((a, b) => a + b, 0);

/** The most views that the learner saw of one sign. */
const mostViewsOfOneSign = ({ state }: BadgeInput) =>
    Math.max(
        0,
        ...Object.values(state.counters.viewsSeen).map(
            (seen) => AVATAR_VIEWS.filter((view) => seen.includes(view)).length,
        ),
    );

const streak = ({ state, today }: BadgeInput) => streakLength(state.xpByDay, today);

/** The badges of docs/web/design.md ("Badges"), in the same order. */
export const BADGES: readonly Badge[] = [
    {
        id: "first-lesson",
        name: "First lesson",
        how: "Finish your first lesson",
        target: 1,
        count: lessonsDone,
    },
    {
        id: "greetings-done",
        name: "Greetings done",
        how: "Finish every lesson in Unit 1",
        target: 1,
        count: firstUnitDone,
    },
    {
        id: "10-signs",
        name: "10 signs",
        how: "Learn 10 signs",
        target: 10,
        count: ({ state }) => signsLearned(state),
    },
    {
        id: "25-signs",
        name: "25 signs",
        how: "Learn 25 signs",
        target: 25,
        count: ({ state }) => signsLearned(state),
    },
    {
        id: "first-practice",
        name: "First practice",
        how: "Practise a sign for the first time",
        target: 1,
        count: ({ state }) => Object.keys(state.practice).length,
    },
    {
        id: "looks-like-it",
        name: "Looks like it",
        how: "Get your first “Looks like” result",
        target: 1,
        count: ({ state }) =>
            Object.values(state.practice).filter((last) => last.outcome === "looks_like").length,
    },
    {
        id: "slow-and-steady",
        name: "Slow and steady",
        how: "Watch signs at half speed 10 times",
        target: 10,
        count: halfSpeedWatches,
    },
    {
        id: "every-angle",
        name: "Every angle",
        how: "See one sign from all 3 sides",
        target: AVATAR_VIEWS.length,
        count: mostViewsOfOneSign,
    },
    {
        id: "7-day-streak",
        name: "7-day streak",
        how: "Earn XP on 7 days in a row",
        target: 7,
        count: streak,
    },
    {
        id: "30-day-streak",
        name: "30-day streak",
        how: "Earn XP on 30 days in a row",
        target: 30,
        count: streak,
    },
];

/**
 * Adds the badges that the learner earns now, with the day `today`. It returns a new state and the
 * new badges. It does not change the old state. A badge is never taken away and keeps its first day.
 * Call it after every change, because `practice` keeps only the last result of each sign.
 */
export function awardBadges(
    state: ProgressState,
    units: readonly Unit[],
    today: string,
): { state: ProgressState; earned: Badge[] } {
    const input = { state, units, today };
    const earned = BADGES.filter(
        (badge) => !Object.hasOwn(state.badges, badge.id) && badge.count(input) >= badge.target,
    );
    if (earned.length === 0) {
        return { state, earned };
    }
    const added = Object.fromEntries(earned.map((badge) => [badge.id, today]));
    return { state: { ...state, badges: { ...state.badges, ...added } }, earned };
}
