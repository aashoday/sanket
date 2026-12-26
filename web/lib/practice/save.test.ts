import { expect, it } from "vitest";

import { createInitialState, progressSchema } from "@/lib/progress/state";

import { savePractice } from "./save";

it("gives XP for the first 3 times on a day, and none for the 4th", () => {
    let state = createInitialState();
    const earned: number[] = [];
    for (let i = 0; i < 4; i += 1) {
        const saved = savePractice(state, "hello", "looks_like", "2026-12-26");
        state = saved.state;
        earned.push(saved.earned);
    }
    expect(earned).toEqual([5, 5, 5, 0]);
    expect(state.xp).toBe(15);
    expect(savePractice(state, "red", "not_sure", "2026-12-26").earned).toBe(1);
    expect(savePractice(state, "hello", "looks_like", "2026-12-27").earned).toBe(5);
});

it("keeps the last result of each sign, also when there is no XP", () => {
    let state = createInitialState();
    for (const outcome of ["looks_like", "looks_like", "looks_like", "not_sure"] as const) {
        state = savePractice(state, "hello", outcome, "2026-12-26").state;
    }
    state = savePractice(state, "red", "does_not_look_like", "2026-12-27").state;
    expect(state.practice).toEqual({
        hello: { outcome: "not_sure", day: "2026-12-26" },
        red: { outcome: "does_not_look_like", day: "2026-12-27" },
    });
    expect(progressSchema.safeParse(state).success).toBe(true);
});
