import type { OutlineLesson, OutlineUnit } from "@/lib/course-outline";
import { lessonCard } from "@/lib/lesson/cards";
import type { ProgressState } from "@/lib/progress/state";
import { count } from "@/lib/progress/summary";

export type LearnSummary = {
    /** The slugs of the signs that the learner got right at least once. Their feathers are lit. */
    learned: ReadonlySet<string>;
    lit: number;
    total: number;
    /** The first lesson that is ready and not done. It is null when there is none. */
    next: OutlineLesson | null;
    /** The goal of the next lesson, or what the learner reached. */
    heading: string;
    /** One or two short sentences about it. */
    line: string;
    action: { href: string; label: string };
};

/** A lesson is done when the learner finished it once. The badges use the same rule. */
export const isDone = (state: ProgressState, lesson: { id: string }): boolean =>
    Object.hasOwn(state.lessons, lesson.id);

export const knownIn = (learned: ReadonlySet<string>, lesson: OutlineLesson): number =>
    lesson.signs.filter(({ slug }) => learned.has(slug)).length;

function top(
    lessons: readonly OutlineLesson[],
    next: OutlineLesson | null,
    learned: ReadonlySet<string>,
): Pick<LearnSummary, "heading" | "line" | "action"> {
    if (next) {
        const known = knownIn(learned, next);
        const left = next.signs.length - known;
        return {
            heading: lessonCard(next).goal,
            line:
                known === 0
                    ? `Next lesson: ${count(left, "new feather")}`
                    : left > 0
                      ? `${count(left, "feather")} to go in this lesson`
                      : "You know every sign in this lesson. Now finish it.",
            action: { href: `/learn/${next.id}`, label: known === 0 ? "Start" : "Continue" },
        };
    }
    const action = { href: "/practice", label: "Practise a sign" };
    if (!lessons.some(({ ready }) => ready)) {
        return {
            heading: "The lessons are not ready yet",
            line: "We are working on them. You can look at the signs in Practice now.",
            action,
        };
    }
    return lessons.every(({ ready }) => ready)
        ? {
              heading: "You finished every lesson",
              line: "Practise your signs to keep them.",
              action,
          }
        : {
              heading: "You finished every lesson that is ready",
              line: "More lessons are coming. Until then, practise what you know.",
              action,
          };
}

/** What the top of Learn says for this learner. */
export function learnSummary(units: readonly OutlineUnit[], state: ProgressState): LearnSummary {
    const learned = new Set(
        Object.keys(state.signs).filter((slug) => state.signs[slug].correct > 0),
    );
    // A sign can be in more than one unit.
    const slugs = new Set(units.flatMap(({ signs }) => signs.map(({ slug }) => slug)));
    const lessons = units.flatMap((unit) => unit.lessons);
    const next = lessons.find((lesson) => lesson.ready && !isDone(state, lesson)) ?? null;
    return {
        learned,
        lit: [...slugs].filter((slug) => learned.has(slug)).length,
        total: slugs.size,
        next,
        ...top(lessons, next, learned),
    };
}
