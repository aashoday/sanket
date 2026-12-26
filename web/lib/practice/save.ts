import type { PracticeOutcome, ProgressState } from "@/lib/progress/state";
import { awardXp } from "@/lib/progress/xp";

/** Saves the last result of a sign and gives its XP. It returns a new state and the XP earned. */
export function savePractice(
    state: ProgressState,
    sign: string,
    outcome: PracticeOutcome,
    day: string,
): { state: ProgressState; earned: number } {
    const { state: next, earned } = awardXp(state, { type: "practice", sign, outcome }, day);
    return {
        state: { ...next, practice: { ...next.practice, [sign]: { outcome, day } } },
        earned,
    };
}
