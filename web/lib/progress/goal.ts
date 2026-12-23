import type { DailyGoal } from "@/lib/progress/state";

/** The goals that the learner can pick on Progress. The default is 30 (see `DEFAULT_DAILY_GOAL`). */
export const DAILY_GOALS: readonly DailyGoal[] = [10, 20, 30, 50];

export type GoalRing = {
    /** Today's XP as a share of the goal, from 0 to 1. It stays at 1 when the learner passes the goal. */
    share: number;
    /** The share as a whole percent, rounded down. It is 100 only when the goal is reached. */
    percent: number;
    reached: boolean;
    /** The same as text, next to the ring and for screen readers. */
    words: string;
};

/** The ring of the daily goal. `xpToday` is the XP of the local day, a whole number from 0. */
export function goalRing(xpToday: number, goal: DailyGoal): GoalRing {
    const capped = Math.min(xpToday, goal);
    // Whole-number maths first, so that 29 of 50 gives exactly 58 and not 57.99999999999999.
    const percent = Math.floor((capped * 100) / goal);
    const reached = xpToday >= goal;
    const words = reached
        ? `Goal reached: ${xpToday} of ${goal} XP today.`
        : `${xpToday} of ${goal} XP today, ${percent} percent of your daily goal.`;
    return { share: capped / goal, percent, reached, words };
}
