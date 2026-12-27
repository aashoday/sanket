import type { ProgressState } from "@/lib/progress/state";
import { SIGNERS, type SignerId } from "./address";

/**
 * Who signs. Noor teaches the first lesson. After each finished lesson, one more signer joins, in
 * the order of `SIGNERS`, and signs the next lesson. When all have joined, they take turns.
 *
 * The signer of a repeated lesson follows from its place in the course, so the repeats also take
 * turns. It all follows from the finished lessons, so nothing more is saved.
 */
const CAST = Object.keys(SIGNERS) as SignerId[];

const lessonsDone = (state: ProgressState) => Object.keys(state.lessons).length;

/** The signer of the lesson that the learner starts now. `course` has all lessons in order. */
export function signerFor(
    state: ProgressState,
    lesson: string,
    course: readonly string[],
): SignerId {
    const done = lessonsDone(state);
    if (!(lesson in state.lessons)) return CAST[done % CAST.length];
    // Only a signer who has joined. An old lesson that left the course has no place.
    const place = Math.max(0, course.indexOf(lesson));
    return CAST[place % Math.min(CAST.length, done + 1)];
}

/** The signer who joins with this lesson. Null for a repeated lesson, or when all have joined. */
export function joinedBy(before: ProgressState, after: ProgressState): SignerId | null {
    const done = lessonsDone(after);
    return done > lessonsDone(before) && done < CAST.length ? CAST[done] : null;
}
