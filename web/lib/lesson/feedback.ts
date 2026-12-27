import { XP } from "@/lib/progress/xp";

import { signsOf } from "./plan";
import type { FeedbackResult, LessonState } from "./run";

export type FeedbackText = {
    result: FeedbackResult;
    heading: string;
    body: string;
    /** The sign whose feather lights now, or null. */
    lights: string | null;
};

const HEADINGS: Record<FeedbackResult, string> = {
    right: "Correct!",
    wrong: "Not this time",
    unsure: "I’m not sure",
};

/** "A", "A" and "B", "A", "B" and "C". */
export function listWords(words: readonly string[]): string {
    const quoted = words.map((word) => `“${word}”`);
    const last = quoted.pop() ?? "";
    return quoted.length > 0 ? `${quoted.join(", ")} and ${last}` : last;
}

/**
 * The words after an answer (docs/web/design.md, "Feedback"), or null when there is no feedback to
 * show. `word` gives the English word of a sign. `known` has the signs that the learner knew before
 * this lesson.
 */
export function feedbackText(
    state: LessonState,
    word: (sign: string) => string,
    known: ReadonlySet<string>,
): FeedbackText | null {
    const { phase, queue, position } = state;
    if (phase.name !== "feedback") return null;
    const { exercise, planned } = queue[position];
    const { result, missed, firstRight, answer } = phase;
    const say = (body: string[], lights: string | null = null): FeedbackText => ({
        result,
        heading: HEADINGS[result],
        body: body.filter(Boolean).join(" "),
        lights,
    });

    if (result === "unsure") {
        return say([
            "Sanket could not tell this time. Good light helps, and your face and both hands inside the dotted line.",
        ]);
    }

    if (result === "right") {
        // An extra question gives no XP.
        const xp = planned === null ? "" : `You earned ${XP.exerciseFirstTimeRight} XP.`;
        if (exercise.kind === "match") {
            return say([xp, `You matched all ${exercise.signs.length} pairs.`]);
        }
        const { sign } = exercise;
        const looks = exercise.kind === "sign-it" ? `That looks like “${word(sign)}”.` : "";
        if (!known.has(sign) && firstRight.includes(sign)) {
            return say([xp, looks, `The feather for “${word(sign)}” is lit.`], sign);
        }
        return say([xp, looks || `This sign is “${word(sign)}”.`]);
    }

    // A sign comes back only a few times, so do not promise more than the queue holds.
    const later = new Set(queue.slice(position + 1).flatMap((item) => signsOf(item.exercise)));
    const comeBack = !missed.every((sign) => later.has(sign))
        ? "That’s OK."
        : `That’s OK. You will see ${missed.length > 1 ? "these signs" : "this sign"} again later in this lesson.`;
    switch (exercise.kind) {
        case "which-sign":
        case "which-clip": {
            const chosen = answer.kind === "choice" ? word(answer.choice) : "";
            const right =
                exercise.kind === "which-sign"
                    ? `This sign is “${word(exercise.sign)}”.`
                    : `“${word(exercise.sign)}” is clip ${exercise.options.indexOf(exercise.sign) + 1}.`;
            return say([right, `You chose “${chosen}”.`, comeBack]);
        }
        case "match":
            return say([
                missed.length > 1
                    ? `${listWords(missed.map(word))} had the wrong clips.`
                    : `${listWords(missed.map(word))} had the wrong clip.`,
                comeBack,
            ]);
        case "sign-it":
            return say([
                `That does not look like “${word(exercise.sign)}” yet.`,
                "Sanket can be wrong.",
                comeBack,
            ]);
    }
}
