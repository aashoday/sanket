import { describe, expect, it } from "vitest";

import {
    DEFAULT_DAILY_GOAL,
    PROGRESS_VERSION,
    createInitialState,
    progressSchema,
    type ProgressState,
} from "@/lib/progress/state";

/** A valid state with some data. Each test changes its own copy. */
function makeState(): ProgressState {
    return {
        version: 1,
        xp: 7,
        xpByDay: { "2026-12-19": 5, "2026-12-20": 2 },
        signs: { hello: { firstSeen: "2026-12-19", lastSeen: "2026-12-20", correct: 2, box: 2 } },
        lessons: { "greetings-1": "2026-12-19" },
        practice: { hello: { outcome: "looks_like", day: "2026-12-20" } },
        practiceToday: { day: "2026-12-20", counts: { hello: 2 } },
        badges: { "first-lesson": "2026-12-19" },
        counters: { halfSpeedWatches: { hello: 3 }, viewsSeen: { hello: ["front", "side"] } },
        settings: { dailyGoal: 20 },
    };
}

describe("createInitialState", () => {
    it("is a valid empty state with the default goal", () => {
        const state = createInitialState();
        expect(progressSchema.parse(state)).toEqual(state);
        expect(state.version).toBe(PROGRESS_VERSION);
        expect(state.xp).toBe(0);
        expect(state.settings.dailyGoal).toBe(DEFAULT_DAILY_GOAL);
        expect(DEFAULT_DAILY_GOAL).toBe(30);
    });

    it("gives a new object each time", () => {
        const first = createInitialState();
        first.xpByDay["2026-12-20"] = 5;
        expect(createInitialState().xpByDay).toEqual({});
    });
});

describe("progressSchema", () => {
    it("accepts a state with data", () => {
        const state = makeState();
        expect(progressSchema.parse(state)).toEqual(state);
    });

    it.each([
        ["another version", { version: 2 }],
        ["a negative xp", { xp: -1 }],
        ["a xp that is not a whole number", { xp: 7.5 }],
        ["a daily goal that is not allowed", { settings: { dailyGoal: 25 } }],
        ["a day that does not exist", { xpByDay: { "2026-13-01": 7 } }],
        ["a sign key that is not a slug", { signs: { "Bad Key": makeState().signs.hello } }],
        [
            "a Practice outcome that does not exist",
            { practice: { hello: { outcome: "yes", day: "2026-12-20" } } },
        ],
        ["a lesson day that does not exist", { lessons: { "greetings-1": "2026-02-30" } }],
        ["a review box of 0", { signs: { hello: { ...makeState().signs.hello, box: 0 } } }],
        ["a review box of 6", { signs: { hello: { ...makeState().signs.hello, box: 6 } } }],
        [
            "a negative correct count",
            { signs: { hello: { ...makeState().signs.hello, correct: -1 } } },
        ],
        [
            "a negative practice count",
            { practiceToday: { day: "2026-12-20", counts: { hello: -1 } } },
        ],
        [
            "a practice day that does not exist",
            { practiceToday: { day: "2026-02-30", counts: {} } },
        ],
    ])("rejects %s", (_name, change) => {
        expect(progressSchema.safeParse({ ...makeState(), ...change }).success).toBe(false);
    });

    it("rejects a state with a missing field", () => {
        const withoutBadges = Object.fromEntries(
            Object.entries(makeState()).filter(([key]) => key !== "badges"),
        );
        expect(progressSchema.safeParse(withoutBadges).success).toBe(false);
    });

    it("rejects an xp that is not the sum of xpByDay", () => {
        const result = progressSchema.safeParse({ ...makeState(), xp: 8 });
        expect(result.success).toBe(false);
        expect(result.error?.issues[0].path).toEqual(["xp"]);
    });

    it("rejects a sign with firstSeen after lastSeen", () => {
        const sign = { ...makeState().signs.hello, firstSeen: "2026-12-21" };
        const result = progressSchema.safeParse({ ...makeState(), signs: { hello: sign } });
        expect(result.success).toBe(false);
        expect(result.error?.issues[0].path).toEqual(["signs"]);
    });
});
