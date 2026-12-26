import type { PracticeOutcome } from "@/lib/progress/state";

export type Attempt = {
    /** The sign in the video, and the sign that the learner "chose". */
    sign: string;
    outcome: PracticeOutcome;
    /** The sign that the model named, or null if it was not asked. */
    top: string | null;
    frames: number;
    ms: number;
};

/**
 * The results of the right attempts. "doesNotLookLike" is also the number of videos in which the
 * model is sure of another sign. A learner who chose that other sign would get "Looks like".
 */
export function measure(attempts: readonly Attempt[]) {
    const count = (test: (attempt: Attempt) => boolean) => attempts.filter(test).length;
    return {
        videos: attempts.length,
        looksLike: count(({ outcome }) => outcome === "looks_like"),
        doesNotLookLike: count(({ outcome }) => outcome === "does_not_look_like"),
        notSure: count(({ outcome }) => outcome === "not_sure"),
        topIsRight: count(({ sign, top }) => sign === top),
        meanMs: Math.round(attempts.reduce((sum, { ms }) => sum + ms, 0) / attempts.length),
    };
}
