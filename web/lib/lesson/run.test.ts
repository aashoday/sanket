import { describe, expect, it } from "vitest";

import { planLesson, signsOf, type Exercise, type LessonPlan } from "@/lib/lesson/plan";
import { seededRandom } from "@/lib/lesson/random";
import {
    COME_BACK_AFTER,
    MAX_COME_BACKS,
    currentExercise,
    lessonResult,
    startLesson,
    stepLesson,
    type Answer,
    type LessonEvent,
    type LessonState,
} from "@/lib/lesson/run";
import { makeLesson } from "@/lib/lesson/testing";

function plan(size = 5, seed = 7): LessonPlan {
    const { lesson, signs } = makeLesson(size);
    return planLesson(lesson, signs, seededRandom(seed));
}

/** The right answer to an exercise. */
function right(exercise: Exercise): Answer {
    switch (exercise.kind) {
        case "which-sign":
        case "which-clip":
            return { kind: "choice", choice: exercise.sign };
        case "match":
            return { kind: "match", pairs: exercise.signs.map((sign) => [sign, sign]) };
        case "sign-it":
            return { kind: "sign-it", outcome: "looks_like" };
    }
}

/** A wrong answer to an exercise. For a match, only its first sign is wrong. */
function wrong(exercise: Exercise): Answer {
    switch (exercise.kind) {
        case "which-sign":
        case "which-clip":
            return { kind: "choice", choice: exercise.options.find((o) => o !== exercise.sign)! };
        case "match": {
            const [a, b, c] = exercise.signs;
            return {
                kind: "match",
                pairs: [
                    [a, b],
                    [b, a],
                    [c, c],
                ],
            };
        }
        case "sign-it":
            return { kind: "sign-it", outcome: "does_not_look_like" };
    }
}

type Choice = "right" | "wrong" | "unsure" | "skip";

/** Plays a lesson. `choose` decides each answer from the exercise and its place in the queue. */
function play(state: LessonState, choose: (exercise: Exercise, step: number) => Choice) {
    const seen: Exercise[] = [];
    for (let step = 0; state.phase.name !== "done"; step++) {
        if (step > 100) throw new Error("the lesson never ends");
        const exercise = currentExercise(state)!;
        seen.push(exercise);
        const choice = choose(exercise, step);
        if (choice === "skip") {
            state = stepLesson(state, { type: "skip" });
            continue;
        }
        const answer: Answer =
            choice === "unsure"
                ? { kind: "sign-it", outcome: "not_sure" }
                : choice === "right"
                  ? right(exercise)
                  : wrong(exercise);
        state = stepLesson(state, { type: "answer", answer });
        expect(state.phase.name).toBe("feedback");
        state = stepLesson(state, { type: "continue" });
    }
    return { state, seen, result: lessonResult(state)! };
}

describe("running a lesson", () => {
    it.each([4, 5, 6])(
        "an all-right run of %i signs: 8 exercises, all first time right",
        (size) => {
            const { seen, result } = play(startLesson(plan(size)), () => "right");

            expect(seen).toHaveLength(8);
            expect(result.firstTimeRight).toBe(8);
            expect(result.skipped).toBe(0);
            expect(result.missed).toEqual([]);
            expect(result.exercises.map((e) => e.outcome)).toEqual(Array(8).fill("right"));
        },
    );

    it("one wrong answer: the sign comes back after 2 other exercises, and does not count", () => {
        const lessonPlan = plan();
        const first = lessonPlan.exercises[0] as Extract<Exercise, { sign: string }>;
        const { seen, result } = play(startLesson(lessonPlan), (_e, step) =>
            step === 0 ? "wrong" : "right",
        );

        expect(seen).toHaveLength(9);
        expect(seen[1 + COME_BACK_AFTER]).toEqual(lessonPlan.repeats[first.sign]);
        expect(result.exercises[0].outcome).toBe("wrong");
        expect(result.firstTimeRight).toBe(7);
        expect(result.missed).toEqual([first.sign]);
    });

    it("a wrong answer near the end comes back at the end", () => {
        const lessonPlan = plan();
        const { seen } = play(startLesson(lessonPlan), (_e, step) =>
            step === 6 ? "wrong" : "right",
        );
        const missed = lessonPlan.exercises[6] as Extract<Exercise, { sign: string }>;

        expect(seen).toHaveLength(9);
        expect(seen[8]).toEqual(lessonPlan.repeats[missed.sign]);
    });

    it("a wrong match brings back each missed sign", () => {
        const lessonPlan = plan();
        const match = lessonPlan.exercises[3] as Extract<Exercise, { kind: "match" }>;
        const { state, seen, result } = play(startLesson(lessonPlan), (_e, step) =>
            step === 3 ? "wrong" : "right",
        );

        expect(seen).toHaveLength(10);
        expect(seen.slice(6, 8)).toEqual([
            lessonPlan.repeats[match.signs[0]],
            lessonPlan.repeats[match.signs[1]],
        ]);
        expect(result.exercises[3]).toEqual({
            kind: "match",
            signs: match.signs,
            outcome: "wrong",
        });
        expect(result.missed.sort()).toEqual([match.signs[0], match.signs[1]].sort());
        expect(state.comeBacks).toEqual({ [match.signs[0]]: 1, [match.signs[1]]: 1 });
    });

    it("keeps the signs that were right at least once, also when they came back", () => {
        const lessonPlan = plan();
        const first = lessonPlan.exercises[0] as Extract<Exercise, { kind: "which-sign" }>;
        const all = play(startLesson(lessonPlan), (e, step) => (step === 0 ? "wrong" : "right"));
        expect(all.result.missed).toEqual([first.sign]);
        expect(all.result.right).toEqual(lessonPlan.signs);

        // A wrong match here has one right pair. No other answer is right.
        const match = lessonPlan.exercises.find((exercise) => exercise.kind === "match")!;
        const none = play(startLesson(lessonPlan), () => "wrong").result;
        expect(none.right).toEqual([signsOf(match)[2]]);
    });

    it("a missed 'Sign it yourself' comes back as 'Sign it yourself'", () => {
        const lessonPlan = plan();
        const { seen } = play(startLesson(lessonPlan), (e, step) =>
            step === 5 ? "wrong" : "right",
        );

        expect(lessonPlan.exercises[5].kind).toBe("sign-it");
        expect(seen[8]).toEqual(lessonPlan.exercises[5]);
    });

    it.each([
        ["looks_like", "right", []],
        ["does_not_look_like", "wrong", ["SIGN"]],
        ["not_sure", "unsure", []],
    ] as const)("'%s' gives the feedback %s", (outcome, result, missed) => {
        const lessonPlan = plan();
        const signIt = lessonPlan.exercises[5] as Extract<Exercise, { kind: "sign-it" }>;
        const answer: Answer = { kind: "sign-it", outcome };

        const state = stepLesson(
            { ...startLesson(lessonPlan), position: 5 },
            { type: "answer", answer },
        );

        expect(state.phase).toEqual({
            name: "feedback",
            result,
            missed: missed.map(() => signIt.sign),
            firstRight: result === "right" ? [signIt.sign] : [],
            answer,
        });
    });

    it("'I'm not sure' is not wrong: nothing comes back, nothing is missed, and no first-time right", () => {
        const lessonPlan = plan();
        const { seen, result, state } = play(startLesson(lessonPlan), (e) =>
            e.kind === "sign-it" ? "unsure" : "right",
        );

        expect(seen).toHaveLength(8);
        expect(result.exercises.filter((e) => e.kind === "sign-it").map((e) => e.outcome)).toEqual([
            "unsure",
            "unsure",
        ]);
        expect(result.unsure).toBe(2);
        expect(result.firstTimeRight).toBe(6);
        expect(result.missed).toEqual([]);
        expect(state.comeBacks).toEqual({});
    });

    it("a skip is not a wrong answer, gives no feedback and brings nothing back", () => {
        const lessonPlan = plan();
        const { seen, result } = play(startLesson(lessonPlan), (e) =>
            e.kind === "sign-it" ? "skip" : "right",
        );

        expect(seen).toHaveLength(8);
        expect(result.skipped).toBe(2);
        expect(result.firstTimeRight).toBe(6);
        expect(result.missed).toEqual([]);
        expect(result.exercises.filter((e) => e.outcome === "wrong")).toHaveLength(0);
    });

    it("can skip any type, for example when its clip did not load", () => {
        const { seen, result } = play(startLesson(plan()), (e) =>
            e.kind === "which-sign" ? "skip" : "right",
        );
        const skipped = plan().exercises.filter(({ kind }) => kind === "which-sign").length;
        expect(seen).toHaveLength(8);
        expect(result.skipped).toBe(skipped);
        expect(result.firstTimeRight).toBe(8 - skipped);
        expect(result.missed).toEqual([]);
    });

    it("a sign comes back at most twice, so an all-wrong lesson ends", () => {
        const { seen, result, state } = play(startLesson(plan(4)), () => "wrong");

        for (const times of Object.values(state.comeBacks))
            expect(times).toBeLessThanOrEqual(MAX_COME_BACKS);
        expect(seen.length).toBeLessThanOrEqual(8 + 4 * MAX_COME_BACKS);
        expect(result.firstTimeRight).toBe(0);
        expect(result.missed).toEqual(["sign-0", "sign-1", "sign-2", "sign-3"]);
    });

    it("the feedback says what was missed and what was chosen", () => {
        const lessonPlan = plan();
        const exercise = lessonPlan.exercises[0] as Extract<Exercise, { sign: string }>;
        const answer = wrong(exercise);

        const state = stepLesson(startLesson(lessonPlan), { type: "answer", answer });

        expect(state.phase).toEqual({
            name: "feedback",
            result: "wrong",
            missed: [exercise.sign],
            firstRight: [],
            answer,
        });
    });
});

describe("events that do not fit", () => {
    const lessonPlan = plan();
    const asking = startLesson(lessonPlan);
    const feedback = stepLesson(asking, { type: "answer", answer: right(lessonPlan.exercises[0]) });
    const done = play(startLesson(lessonPlan), () => "right").state;

    it.each<[string, LessonState, LessonEvent]>([
        ["continue while asking", asking, { type: "continue" }],
        [
            "an answer of the wrong kind",
            asking,
            { type: "answer", answer: { kind: "sign-it", outcome: "looks_like" } },
        ],
        [
            "an answer during feedback",
            feedback,
            { type: "answer", answer: right(lessonPlan.exercises[0]) },
        ],
        ["skip during feedback", feedback, { type: "skip" }],
        ["anything when done", done, { type: "continue" }],
    ])("%s changes nothing", (_name, state, event) => {
        expect(stepLesson(state, event)).toBe(state);
    });

    it("has no exercise and a result only when done", () => {
        expect(currentExercise(done)).toBeNull();
        expect(lessonResult(asking)).toBeNull();
        expect(lessonResult(feedback)).toBeNull();
    });

    it("does not change the state it is given", () => {
        const before = structuredClone(asking);
        stepLesson(asking, { type: "answer", answer: wrong(lessonPlan.exercises[0]) });

        expect(asking).toEqual(before);
    });

    it("an empty plan is done at once", () => {
        const empty = startLesson({ lessonId: "x", signs: [], exercises: [], repeats: {} });

        expect(lessonResult(empty)).toEqual({
            lessonId: "x",
            exercises: [],
            firstTimeRight: 0,
            unsure: 0,
            skipped: 0,
            missed: [],
            right: [],
        });
    });
});
