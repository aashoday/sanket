import { signsLearned } from "@/lib/progress/badges";
import type { ProgressState } from "@/lib/progress/state";
import { streakLength } from "@/lib/progress/streak";

export type ProgressNumbers = { xp: number; streak: number; signs: number; badges: number };

/** What a progress holds, to compare a saved copy with this device, or to say what is deleted. */
export function progressNumbers(state: ProgressState, today: string): ProgressNumbers {
    return {
        xp: state.xp,
        streak: streakLength(state.xpByDay, today),
        signs: signsLearned(state),
        badges: Object.keys(state.badges).length,
    };
}

/** "1 sign", "2 signs". */
export function count(amount: number, one: string, many = `${one}s`): string {
    return `${amount} ${amount === 1 ? one : many}`;
}
