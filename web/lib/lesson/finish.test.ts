import { describe, expect, it } from "vitest";

import { UNITS } from "@/lib/course-outline";
import { unitsWithClips } from "@/lib/fixtures/course";
import { createInitialState, progressSchema, type ProgressState } from "@/lib/progress/state";

import { finishLesson, lessonAfter } from "./finish";
import type { ExerciseResult, LessonResult, Outcome } from "./run";

const COURSE_UNITS = unitsWithClips();
const LESSON = COURSE_UNITS[0].lessons[0];
const SIGNS = LESSON.signs.map(({ slug }) => slug);
const DAY = "2026-12-26";

function result(outcomes: Outcome[], missed: string[] = [], right: string[] = SIGNS): LessonResult {
    const exercises = outcomes.map((outcome): ExerciseResult => ({
        kind: "which-sign",
        signs: [SIGNS[0]],
        outcome,
    }));
    const total = (wanted: Outcome) => outcomes.filter((outcome) => outcome === wanted).length;
    return {
        lessonId: LESSON.id,
        exercises,
        firstTimeRight: total("right"),
        unsure: total("unsure"),
        skipped: total("skipped"),
        missed,
        right,
    };
}
const times = (count: number, outcome: Outcome): Outcome[] => Array(count).fill(outcome);
const boxes = (state: ProgressState) => SIGNS.map((sign) => state.signs[sign]?.box);

describe("finishLesson", () => {
    it.each([
        ["all right", times(8, "right"), 20],
        ["all wrong", times(8, "wrong"), 4],
        ["one skip", [...times(7, "right"), "skipped" as const], 18],
        ["one not sure", [...times(7, "right"), "unsure" as const], 18],
    ])("%s: gives the XP of the design, on the right day", (_, outcomes, xp) => {
        const before = createInitialState();
        const { state, earned } = finishLesson(before, result(outcomes), DAY);
        expect(earned.xp).toBe(xp);
        expect(state.xp).toBe(xp);
        expect(state.xpByDay).toEqual({ [DAY]: xp });
        expect(before).toEqual(createInitialState());
        expect(progressSchema.safeParse(state).success).toBe(true);
    });

    it("learns the signs that were right, moves them up a box, and gives the first badge", () => {
        const { state, earned } = finishLesson(
            createInitialState(),
            result(times(8, "right")),
            DAY,
        );
        expect(earned.newSigns).toEqual(SIGNS);
        expect(boxes(state)).toEqual(SIGNS.map(() => 2));
        expect(state.lessons).toEqual({ [LESSON.id]: DAY });
        expect(earned.badges.map(({ id }) => id)).toEqual(["first-lesson"]);
        expect(state.badges).toEqual({ "first-lesson": DAY });
    });

    it("learns a sign that was missed and then right, but keeps it in the first box", () => {
        const { state, earned } = finishLesson(
            createInitialState(),
            result(times(8, "right"), [SIGNS[0]]),
            DAY,
        );
        expect(earned.newSigns).toContain(SIGNS[0]);
        expect(state.signs[SIGNS[0]]).toMatchObject({ correct: 1, box: 1 });
    });

    it("does not learn a sign that was never right", () => {
        const { state, earned } = finishLesson(
            createInitialState(),
            result(times(8, "wrong"), SIGNS, []),
            DAY,
        );
        expect(earned.newSigns).toEqual([]);
        for (const sign of SIGNS) {
            expect(state.signs[sign]).toMatchObject({ correct: 0, box: 1 });
        }
    });

    it("gives the XP again for the same lesson, but keeps its first day and finds nothing new", () => {
        const first = finishLesson(createInitialState(), result(times(8, "right")), DAY).state;
        const { state, earned } = finishLesson(first, result(times(8, "right")), "2026-12-27");
        expect(earned).toEqual({ xp: 20, newSigns: [], badges: [] });
        expect(state.xpByDay).toEqual({ [DAY]: 20, "2026-12-27": 20 });
        expect(state.lessons).toEqual({ [LESSON.id]: DAY });
    });
});

describe("lessonAfter", () => {
    const lessons = COURSE_UNITS.flatMap((unit) => unit.lessons);
    const done = (...ids: string[]) => ({
        ...createInitialState(),
        lessons: Object.fromEntries(ids.map((id) => [id, DAY])),
    });

    it("gives the next lesson that is not done", () => {
        expect(lessonAfter(COURSE_UNITS, done(lessons[0].id), lessons[0].id)).toBe(lessons[1]);
        const state = done(lessons[0].id, lessons[1].id);
        expect(lessonAfter(COURSE_UNITS, state, lessons[0].id)).toBe(lessons[2]);
    });

    it("goes back to an earlier lesson after the last one, and gives null when all are done", () => {
        const last = lessons.at(-1)!.id;
        expect(lessonAfter(COURSE_UNITS, done(last), last)).toBe(lessons[0]);
        const all = UNITS.flatMap((unit) => unit.lessons);
        expect(lessonAfter(COURSE_UNITS, done(...all), last)).toBeNull();
    });

    it("never gives a lesson that is not ready", () => {
        const two = unitsWithClips([lessons[0].id, lessons[3].id]);
        expect(lessonAfter(two, done(lessons[0].id), lessons[0].id)?.id).toBe(lessons[3].id);
        expect(lessonAfter(two, done(lessons[0].id, lessons[3].id), lessons[3].id)).toBeNull();
    });
});
