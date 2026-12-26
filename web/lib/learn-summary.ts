import type { OutlineLesson, OutlineUnit } from "@/lib/course-outline";
import type { ProgressState } from "@/lib/progress/state";
import { count } from "@/lib/progress/summary";

export type LearnSummary = {
    /** The slugs of the signs that the learner got right at least once. Their feathers are lit. */
    learned: ReadonlySet<string>;
    lit: number;
    total: number;
    /** The first lesson that is not done. It is null when all lessons are done. */
    next: OutlineLesson | null;
    /** What to do now, in one or two short sentences. */
    line: string;
    action: { href: string; label: string };
};

/** A lesson is done when the learner finished it once. The badges use the same rule. */
export const isDone = (state: ProgressState, lesson: { id: string }): boolean =>
    Object.hasOwn(state.lessons, lesson.id);

export const knownIn = (learned: ReadonlySet<string>, lesson: OutlineLesson): number =>
    lesson.signs.filter(({ slug }) => learned.has(slug)).length;

/** What the top of Learn says for this learner. */
export function learnSummary(units: readonly OutlineUnit[], state: ProgressState): LearnSummary {
    const learned = new Set(
        Object.keys(state.signs).filter((slug) => state.signs[slug].correct > 0),
    );
    // A sign can be in more than one unit.
    const slugs = new Set(units.flatMap(({ signs }) => signs.map(({ slug }) => slug)));
    const lessons = units.flatMap((unit) => unit.lessons);
    const next = lessons.find((lesson) => !isDone(state, lesson)) ?? null;
    const numbers = {
        learned,
        lit: [...slugs].filter((slug) => learned.has(slug)).length,
        total: slugs.size,
        next,
    };
    if (next === null) {
        return {
            ...numbers,
            line: "You finished every lesson. Practise your signs to keep them.",
            action: { href: "/practice", label: "Practise a sign" },
        };
    }

    const href = `/learn/${next.id}`;
    const known = knownIn(learned, next);
    if (known > 0) {
        const left = next.signs.length - known;
        return {
            ...numbers,
            line:
                left > 0
                    ? `Learn a sign to light its feather. ${count(left, "sign")} to go in ${next.title}.`
                    : `You know every sign in ${next.title}. Now finish the lesson.`,
            action: { href, label: `Continue ${next.title}` },
        };
    }
    const done = lessons.filter((lesson) => isDone(state, lesson)).length;
    // No lesson is done, so `next` is the first one.
    if (done === 0) {
        return {
            ...numbers,
            line: "Every feather is a sign. Learn one, and Mor lights it.",
            action: { href, label: "Start lesson 1" },
        };
    }
    const words = next.signs.slice(0, 2).map(({ word }) => word);
    return {
        ...numbers,
        line: `You finished ${count(done, "lesson")}. Next: ${words.join(", ")}${next.signs.length > 2 ? " and more" : ""}.`,
        action: { href, label: `Start ${next.title}` },
    };
}
