import type { Exercise } from "./plan";
import type { LessonState } from "./run";

/** "2 of 8". It counts the signs that came back too, so the total can grow during a lesson. */
export function lessonStep(state: LessonState): { number: number; total: number } {
    const total = state.queue.length;
    return { number: state.phase.name === "done" ? total : state.position + 1, total };
}

/** The number keys 1 to `count` choose an option. Gives its index, or null for any other key. */
export function optionForKey(key: string, count: number): number | null {
    if (!/^[1-9]$/.test(key)) return null;
    const index = Number(key) - 1;
    return index < count ? index : null;
}

/** The heading of an exercise. In "Which sign is this?" the word is the answer, so it is not here. */
export function exerciseHeading(exercise: Exercise, word: (sign: string) => string): string {
    switch (exercise.kind) {
        case "which-sign":
            return "Which sign is this?";
        case "which-clip":
            return `Which clip shows “${word(exercise.sign)}”?`;
        case "match":
            return "Match the signs to the words";
        case "sign-it":
            return "Now you sign it";
    }
}

/** The sign that "Watch again" plays after a wrong answer: the right one, or the first missed one. */
export function signToWatch(exercise: Exercise, missed: readonly string[]): string {
    return exercise.kind === "match" ? (missed[0] ?? exercise.signs[0]) : exercise.sign;
}

/**
 * "Match the pairs" while the learner taps. `clip` is the clip that waits for its word. `pairs` maps
 * the sign of a clip to the sign of the word the learner gave it. Nothing here says if a pair is
 * right: the lesson engine decides that after "Check".
 */
export type MatchPicks = { clip: string | null; pairs: Readonly<Record<string, string>> };

export const NO_PICKS: MatchPicks = { clip: null, pairs: {} };

/** Tap a clip. A clip that has a word already gives it back, so the learner can change it. */
export function pickClip(picks: MatchPicks, clip: string): MatchPicks {
    if (picks.clip === clip) return { ...picks, clip: null };
    const pairs = Object.fromEntries(
        Object.entries(picks.pairs).filter(([given]) => given !== clip),
    );
    return { clip, pairs };
}

/** Tap a word. Without a waiting clip, nothing happens. A word belongs to one clip at a time. */
export function pickWord(picks: MatchPicks, word: string): MatchPicks {
    if (picks.clip === null) return picks;
    const pairs = Object.fromEntries(
        Object.entries(picks.pairs).filter(([, given]) => given !== word),
    );
    return { clip: null, pairs: { ...pairs, [picks.clip]: word } };
}

/** The clip that has this word, or null. */
export function clipOfWord(picks: MatchPicks, word: string): string | null {
    return Object.entries(picks.pairs).find(([, given]) => given === word)?.[0] ?? null;
}

/** The pairs for the lesson engine, as [the sign of the clip, the sign of the word]. */
export function matchAnswer(picks: MatchPicks): [clip: string, word: string][] {
    return Object.entries(picks.pairs);
}

/** True when every clip of the exercise has a word. */
export function allPaired(picks: MatchPicks, exercise: Extract<Exercise, { kind: "match" }>) {
    return exercise.clips.every((clip) => Object.hasOwn(picks.pairs, clip));
}
