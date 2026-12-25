import { describe, expect, it } from "vitest";

import { PRACTICE_OUTCOMES, createInitialState, progressSchema } from "@/lib/progress/state";
import {
    PRACTICE_XP_LIMIT_PER_DAY,
    XP,
    awardXp,
    practiceCountOn,
    xpFor,
    type XpEvent,
} from "@/lib/progress/xp";

const DAY_1 = "2026-12-20";
const DAY_2 = "2026-12-21";

const practice = (sign: string, outcome: (typeof PRACTICE_OUTCOMES)[number]): XpEvent => ({
    type: "practice",
    sign,
    outcome,
});

/** Gives all events in order. Returns the last state and the XP of each event. */
function run(events: XpEvent[], day = DAY_1, start = createInitialState()) {
    let state = start;
    const earned: number[] = [];
    for (const event of events) {
        const result = awardXp(state, event, day);
        state = result.state;
        earned.push(result.earned);
    }
    return { state, earned };
}

describe("the XP table", () => {
    it("has the numbers of design.md", () => {
        expect(XP).toEqual({
            exerciseFirstTimeRight: 2,
            lessonComplete: 4,
            reviewSign: 1,
            practiceLooksLike: 5,
            practiceOther: 1,
        });
        expect(PRACTICE_XP_LIMIT_PER_DAY).toBe(3);
    });

    it.each<[string, XpEvent, number]>([
        ["an exercise right at the first try", { type: "exercise", firstTimeRight: true }, 2],
        [
            "an exercise that was not right at the first try",
            { type: "exercise", firstTimeRight: false },
            0,
        ],
        ["finishing a lesson", { type: "lesson_complete" }, 4],
        ["reviewing a sign", { type: "review" }, 1],
        ["Practice: looks like", practice("hello", "looks_like"), 5],
        ["Practice: does not look like", practice("hello", "does_not_look_like"), 1],
        ["Practice: I'm not sure", practice("hello", "not_sure"), 1],
    ])("gives the right XP for %s", (_name, event, expected) => {
        expect(xpFor(event)).toBe(expected);
    });

    it("gives at most 20 XP for a lesson with 8 exercises", () => {
        const events: XpEvent[] = [
            ...Array.from({ length: 8 }, (): XpEvent => ({
                type: "exercise",
                firstTimeRight: true,
            })),
            { type: "lesson_complete" },
        ];
        expect(run(events).state.xp).toBe(20);
    });
});

describe("the practice limit", () => {
    it.each([
        [0, 5],
        [1, 5],
        [2, 5],
        [3, 0],
        [4, 0],
    ])("looks like gives XP only before the limit (already %i times: %i XP)", (count, expected) => {
        expect(xpFor(practice("hello", "looks_like"), count)).toBe(expected);
    });

    it("gives XP for 3 practices of one sign and then 0", () => {
        const { state, earned } = run(Array(5).fill(practice("hello", "looks_like")));
        expect(earned).toEqual([5, 5, 5, 0, 0]);
        expect(state.xp).toBe(15);
        expect(state.practiceToday).toEqual({ day: DAY_1, counts: { hello: 3 } });
    });

    it("counts every result, not only looks like", () => {
        const { earned } = run([
            practice("hello", "does_not_look_like"),
            practice("hello", "not_sure"),
            practice("hello", "looks_like"),
            practice("hello", "looks_like"),
        ]);
        expect(earned).toEqual([1, 1, 5, 0]);
    });

    it("counts each sign on its own", () => {
        const { earned, state } = run([
            practice("hello", "looks_like"),
            practice("hello", "looks_like"),
            practice("hello", "looks_like"),
            practice("hello", "looks_like"),
            practice("thank-you", "looks_like"),
        ]);
        expect(earned).toEqual([5, 5, 5, 0, 5]);
        expect(practiceCountOn(state, "hello", DAY_1)).toBe(3);
        expect(practiceCountOn(state, "thank-you", DAY_1)).toBe(1);
    });

    it("starts again on a new day", () => {
        const first = run(Array(3).fill(practice("hello", "looks_like")), DAY_1);
        expect(practiceCountOn(first.state, "hello", DAY_2)).toBe(0);
        const second = run([practice("hello", "looks_like")], DAY_2, first.state);
        expect(second.earned).toEqual([5]);
        expect(second.state.practiceToday).toEqual({ day: DAY_2, counts: { hello: 1 } });
        expect(second.state.xpByDay).toEqual({ [DAY_1]: 15, [DAY_2]: 5 });
    });

    it("does not count exercises, lessons and reviews", () => {
        const { state } = run([{ type: "review" }, { type: "lesson_complete" }]);
        expect(state.practiceToday).toBeNull();
    });

    it("works for a sign that has the name of an object property", () => {
        const { earned } = run(Array(4).fill(practice("constructor", "looks_like")));
        expect(earned).toEqual([5, 5, 5, 0]);
    });
});

describe("awardXp", () => {
    it("adds XP to the total and to the day", () => {
        const result = awardXp(createInitialState(), { type: "review" }, DAY_1);
        expect(result.earned).toBe(1);
        expect(result.state.xp).toBe(1);
        expect(result.state.xpByDay).toEqual({ [DAY_1]: 1 });
    });

    it("keeps the XP of each day apart", () => {
        const { state } = run([{ type: "review" }, { type: "review" }], DAY_1);
        const next = run([{ type: "review" }], DAY_2, state).state;
        expect(next.xp).toBe(3);
        expect(next.xpByDay).toEqual({ [DAY_1]: 2, [DAY_2]: 1 });
    });

    it("does not change the old state", () => {
        const state = createInitialState();
        const copy = structuredClone(state);
        awardXp(state, practice("hello", "looks_like"), DAY_1);
        expect(state).toEqual(copy);
    });

    it("writes no day when the XP is 0", () => {
        const result = awardXp(
            createInitialState(),
            { type: "exercise", firstTimeRight: false },
            DAY_1,
        );
        expect(result.earned).toBe(0);
        expect(result.state.xpByDay).toEqual({});
    });

    it("always gives a state that passes the schema", () => {
        const { state } = run([
            { type: "exercise", firstTimeRight: true },
            { type: "lesson_complete" },
            { type: "review" },
            ...Array<XpEvent>(5).fill(practice("hello", "looks_like")),
        ]);
        expect(progressSchema.safeParse(state).success).toBe(true);
    });
});
