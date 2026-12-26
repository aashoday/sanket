import { describe, expect, it } from "vitest";

import { addDays } from "@/lib/progress/day";
import { applyAnswer, dueSigns, intervalDays, nextBox } from "@/lib/progress/review";
import { createInitialState, type ProgressState } from "@/lib/progress/state";

function stateWithSigns(signs: ProgressState["signs"]): ProgressState {
    return {
        ...createInitialState(),
        signs,
    };
}

function sign(lastSeen: string, box: number, correct = 0, firstSeen = lastSeen) {
    return { firstSeen, lastSeen, correct, box };
}

describe("nextBox", () => {
    it.each<[number, boolean, number]>([
        [1, true, 2],
        [2, true, 3],
        [3, true, 4],
        [4, true, 5],
        [5, true, 5],
        [1, false, 1],
        [2, false, 1],
        [3, false, 1],
        [4, false, 1],
        [5, false, 1],
    ])("box %i with correct=%s gives box %i", (box, correct, expected) => {
        expect(nextBox(box, correct)).toBe(expected);
    });
});

describe("intervalDays", () => {
    it.each<[number, number]>([
        [1, 1],
        [2, 2],
        [3, 4],
        [4, 7],
        [5, 14],
    ])("box %i has an interval of %i days", (box, days) => {
        expect(intervalDays(box)).toBe(days);
    });

    it.each([0, 6, -1, 1.5])("rejects invalid box %s", (box: number) => {
        expect(() => intervalDays(box)).toThrow(RangeError);
    });
});

describe("dueSigns", () => {
    it("includes a sign on its exact due day", () => {
        const state = stateWithSigns({
            hello: sign("2026-12-25", 1),
        });

        expect(dueSigns(state, "2026-12-26").map((item) => item.slug)).toEqual(["hello"]);
    });

    it("does not include a sign one day before it is due", () => {
        const state = stateWithSigns({
            hello: sign("2026-12-25", 1),
        });

        expect(dueSigns(state, "2026-12-25")).toEqual([]);
    });

    it("returns the most overdue signs first", () => {
        const state = stateWithSigns({
            hello: sign("2026-12-01", 5),
            world: sign("2026-12-10", 1),
        });

        expect(dueSigns(state, "2026-12-26").map((item) => item.slug)).toEqual(["world", "hello"]);
    });

    it("uses alphabetical order when signs have the same due date", () => {
        const state = stateWithSigns({
            zebra: sign("2026-12-25", 1),
            apple: sign("2026-12-25", 1),
        });

        expect(dueSigns(state, "2026-12-26").map((item) => item.slug)).toEqual(["apple", "zebra"]);
    });

    it("does not include unseen signs", () => {
        const state = createInitialState();

        expect(dueSigns(state, "2026-12-26")).toEqual([]);
    });

    it("respects the optional limit", () => {
        const state = stateWithSigns({
            first: sign("2026-12-01", 1),
            second: sign("2026-12-02", 1),
            third: sign("2026-12-03", 1),
        });

        expect(dueSigns(state, "2026-12-26", 2)).toHaveLength(2);
        expect(dueSigns(state, "2026-12-26", 0)).toEqual([]);
    });
});

describe("applyAnswer", () => {
    it("creates a new sign after its first correct answer", () => {
        const state = createInitialState();

        const updated = applyAnswer(state, "hello", true, "2026-12-26");

        expect(updated.signs.hello).toEqual({
            firstSeen: "2026-12-26",
            lastSeen: "2026-12-26",
            correct: 1,
            box: 2,
        });
    });

    it("limits a new sign to one box increase per day", () => {
        let state = createInitialState();

        state = applyAnswer(state, "hello", true, "2026-12-26");
        state = applyAnswer(state, "hello", true, "2026-12-26");
        state = applyAnswer(state, "hello", true, "2026-12-26");

        expect(state.signs.hello).toEqual({
            firstSeen: "2026-12-26",
            lastSeen: "2026-12-26",
            correct: 3,
            box: 2,
        });
    });

    it("creates a new sign in Box 1 after a wrong answer", () => {
        const state = createInitialState();

        const updated = applyAnswer(state, "hello", false, "2026-12-26");

        expect(updated.signs.hello).toEqual({
            firstSeen: "2026-12-26",
            lastSeen: "2026-12-26",
            correct: 0,
            box: 1,
        });
    });

    it("keeps a sign in Box 1 after a wrong answer followed by a right answer on the same day", () => {
        let state = createInitialState();

        state = applyAnswer(state, "hello", false, "2026-12-26");
        state = applyAnswer(state, "hello", true, "2026-12-26");

        expect(state.signs.hello).toEqual({
            firstSeen: "2026-12-26",
            lastSeen: "2026-12-26",
            correct: 1,
            box: 1,
        });
    });

    it("updates an existing sign after a correct answer", () => {
        const state = stateWithSigns({
            hello: sign("2026-12-20", 2, 3, "2026-12-10"),
        });

        const updated = applyAnswer(state, "hello", true, "2026-12-26");

        expect(updated.signs.hello).toEqual({
            firstSeen: "2026-12-10",
            lastSeen: "2026-12-26",
            correct: 4,
            box: 3,
        });
    });

    it("increases the box by one on the next day", () => {
        let state = createInitialState();

        state = applyAnswer(state, "hello", true, "2026-12-26");
        state = applyAnswer(state, "hello", true, "2026-12-27");

        expect(state.signs.hello).toEqual({
            firstSeen: "2026-12-26",
            lastSeen: "2026-12-27",
            correct: 2,
            box: 3,
        });
    });

    it("resets the box after a wrong answer without reducing correct count", () => {
        const state = stateWithSigns({
            hello: sign("2026-12-20", 4, 3, "2026-12-10"),
        });

        const updated = applyAnswer(state, "hello", false, "2026-12-26");

        expect(updated.signs.hello).toEqual({
            firstSeen: "2026-12-10",
            lastSeen: "2026-12-26",
            correct: 3,
            box: 1,
        });
    });

    it("does not move lastSeen backwards when given an earlier date", () => {
        const state = stateWithSigns({
            hello: sign("2026-12-26", 2, 3, "2026-12-20"),
        });

        const updated = applyAnswer(state, "hello", true, "2026-12-25");

        expect(updated.signs.hello).toEqual({
            firstSeen: "2026-12-20",
            lastSeen: "2026-12-26",
            correct: 4,
            box: 2,
        });
    });

    it("does not mutate the original state", () => {
        const state = stateWithSigns({
            hello: sign("2026-12-20", 2, 3),
        });

        const originalSign = state.signs.hello;
        const updated = applyAnswer(state, "hello", true, "2026-12-26");

        expect(state.signs.hello).toBe(originalSign);
        expect(state.signs.hello.box).toBe(2);
        expect(updated.signs.hello.box).toBe(3);
        expect(updated).not.toBe(state);
        expect(updated.signs).not.toBe(state.signs);
    });
});

describe("review dates", () => {
    it.each<[string, number, string]>([
        ["2026-12-30", 1, "2026-12-31"],
        ["2026-12-31", 1, "2027-01-01"],
        ["2026-02-27", 1, "2026-02-28"],
        ["2026-02-28", 1, "2026-03-01"],
        ["2026-12-25", 14, "2027-01-08"],
    ])("adds the expected calendar days", (day, count, expected) => {
        expect(addDays(day, count)).toBe(expected);
    });
});
