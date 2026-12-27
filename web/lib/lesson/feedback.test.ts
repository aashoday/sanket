import { describe, expect, it } from "vitest";

import { feedbackText, listWords } from "./feedback";
import { planLesson, type Exercise } from "./plan";
import { seededRandom } from "./random";
import { startLesson, stepLesson, type Answer, type LessonState } from "./run";
import { makeLesson } from "./testing";

const { lesson, signs } = makeLesson(5);
const PLAN = planLesson(lesson, signs, seededRandom(7));
const word = (sign: string) => sign.toUpperCase();
const NOBODY: ReadonlySet<string> = new Set();

/** The lesson at its first exercise of this kind, with nothing answered before it. */
function at(kind: Exercise["kind"]): { state: LessonState; exercise: Exercise } {
    const start = startLesson(PLAN);
    const position = start.queue.findIndex((item) => item.exercise.kind === kind);
    return { state: { ...start, position }, exercise: start.queue[position].exercise };
}
const answer = (state: LessonState, given: Answer) =>
    stepLesson(state, { type: "answer", answer: given });
const text = (state: LessonState, known = NOBODY) => feedbackText(state, word, known)!;

const one = <K extends Exercise["kind"]>(kind: K) =>
    at(kind) as { state: LessonState; exercise: Extract<Exercise, { kind: K }> };

describe("feedbackText", () => {
    it("is null when there is no feedback", () => {
        expect(feedbackText(startLesson(PLAN), word, NOBODY)).toBeNull();
    });

    it("right: gives the XP and lights the feather of a new sign", () => {
        const { state, exercise } = one("which-sign");
        const done = answer(state, { kind: "choice", choice: exercise.sign });
        expect(text(done)).toEqual({
            result: "right",
            heading: "Correct!",
            body: `You earned 2 XP. The feather for “${word(exercise.sign)}” is lit.`,
            lights: exercise.sign,
        });
        // The feather lights once, also when the sign comes again in the lesson.
        expect(
            text(
                answer(
                    { ...state, right: [exercise.sign] },
                    { kind: "choice", choice: exercise.sign },
                ),
            ).lights,
        ).toBeNull();
        const known = text(done, new Set([exercise.sign]));
        expect(known.lights).toBeNull();
        expect(known.body).toBe(`You earned 2 XP. This sign is “${word(exercise.sign)}”.`);
    });

    it("wrong: shows the right answer and the chosen one, and promises to come back", () => {
        const { state, exercise } = one("which-sign");
        const choice = exercise.options.find((option) => option !== exercise.sign)!;
        const { heading, body } = text(answer(state, { kind: "choice", choice }));
        expect(heading).toBe("Not this time");
        expect(body).toBe(
            `This sign is “${word(exercise.sign)}”. You chose “${word(choice)}”. That’s OK. You will see this sign again later in this lesson.`,
        );
    });

    it("wrong clip: names the number of the right clip", () => {
        const { state, exercise } = one("which-clip");
        const choice = exercise.options.find((option) => option !== exercise.sign)!;
        const number = exercise.options.indexOf(exercise.sign) + 1;
        expect(text(answer(state, { kind: "choice", choice })).body).toContain(
            `“${word(exercise.sign)}” is clip ${number}. You chose “${word(choice)}”.`,
        );
    });

    it("an extra question gives no XP, and after the last one it promises nothing", () => {
        let { state } = one("which-sign");
        const { sign } =
            (state.queue[0].exercise as Extract<Exercise, { kind: "which-sign" }>) ?? {};
        // Miss this sign every time, and answer everything else right.
        const seen: string[] = [];
        while (state.phase.name !== "done") {
            const { exercise } = state.queue[state.position];
            const right: Answer =
                exercise.kind === "match"
                    ? { kind: "match", pairs: exercise.signs.map((s) => [s, s]) }
                    : exercise.kind === "sign-it"
                      ? {
                            kind: "sign-it",
                            outcome: exercise.sign === sign ? "does_not_look_like" : "looks_like",
                        }
                      : {
                            kind: "choice",
                            choice:
                                exercise.sign === sign
                                    ? exercise.options.find((option) => option !== sign)!
                                    : exercise.sign,
                        };
            state = answer(state, right);
            if (state.phase.name === "feedback" && state.phase.result === "wrong") {
                seen.push(text(state).body);
            }
            state = stepLesson(state, { type: "continue" });
        }
        expect(seen[0]).toContain("again later in this lesson");
        expect(seen.at(-1)).toMatch(/That’s OK\.$/);

        const { state: fresh, exercise } = one("which-sign");
        const extra = {
            ...fresh,
            queue: fresh.queue.map((item) => ({ ...item, planned: null })),
        };
        expect(text(answer(extra, { kind: "choice", choice: exercise.sign })).body).not.toContain(
            "XP",
        );
    });

    it("match: counts the pairs, or names the signs of the wrong ones", () => {
        const { state, exercise } = one("match");
        const [a, b, c] = exercise.signs;
        const right = answer(state, { kind: "match", pairs: exercise.signs.map((s) => [s, s]) });
        expect(text(right)).toMatchObject({
            body: "You earned 2 XP. You matched all 3 pairs.",
            lights: null,
        });
        const wrong = answer(state, {
            kind: "match",
            pairs: [
                [a, b],
                [b, a],
                [c, c],
            ],
        });
        const { body } = text(wrong);
        expect(body).toContain(`${listWords([word(a), word(b)])} had the wrong clips.`);
        expect(body).toContain("these signs again");
        expect(body).not.toContain(word(c));
    });

    it("sign it yourself: says that Sanket can be wrong, and that not sure is not wrong", () => {
        const { state, exercise } = one("sign-it");
        const check = (outcome: "looks_like" | "does_not_look_like" | "not_sure") =>
            text(answer(state, { kind: "sign-it", outcome }));
        expect(check("looks_like").body).toContain(`That looks like “${word(exercise.sign)}”.`);
        expect(check("does_not_look_like").body).toContain("Sanket can be wrong.");
        expect(check("not_sure")).toMatchObject({ result: "unsure", heading: "I’m not sure" });
        expect(check("not_sure").body).not.toContain("again later");
    });
});

it("lists words", () => {
    expect(listWords(["A"])).toBe("“A”");
    expect(listWords(["A", "B", "C"])).toBe("“A”, “B” and “C”");
});
