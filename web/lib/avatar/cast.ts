import type { ProgressState } from "@/lib/progress/state";
import { SIGNERS, type SignerId } from "./address";

/**
 * Who signs. Noor teaches the first lesson. After each finished lesson, one more signer joins, in
 * the order of `SIGNERS`, and signs the next lesson. When all have joined, they take turns.
 *
 * It follows from the finished lessons, so nothing more is saved.
 */
const CAST = Object.keys(SIGNERS) as SignerId[];

const lessonsDone = (state: ProgressState) => Object.keys(state.lessons).length;

/** The signer of the lesson that the learner starts now. */
export function signerFor(state: ProgressState): SignerId {
    return CAST[lessonsDone(state) % CAST.length];
}

/** The signer who joins with this lesson. Null for a repeated lesson, or when all have joined. */
export function joinedBy(before: ProgressState, after: ProgressState): SignerId | null {
    const done = lessonsDone(after);
    return done > lessonsDone(before) && done < CAST.length ? CAST[done] : null;
}
