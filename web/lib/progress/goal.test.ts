import { describe, expect, it } from "vitest";

import { DAILY_GOALS, goalRing } from "@/lib/progress/goal";
import { DEFAULT_DAILY_GOAL, createInitialState, type DailyGoal } from "@/lib/progress/state";

describe("DAILY_GOALS", () => {
    it("are 10, 20, 30 and 50, and 30 is the default", () => {
        expect(DAILY_GOALS).toEqual([10, 20, 30, 50]);
        expect(DEFAULT_DAILY_GOAL).toBe(30);
        expect(createInitialState().settings.dailyGoal).toBe(30);
    });
});

describe("goalRing", () => {
    it.each<[number, DailyGoal, number, number, boolean, string]>([
        [0, 30, 0, 0, false, "0 of 30 XP today, 0 percent of your daily goal."],
        [10, 30, 1 / 3, 33, false, "10 of 30 XP today, 33 percent of your daily goal."],
        [15, 30, 0.5, 50, false, "15 of 30 XP today, 50 percent of your daily goal."],
        [29, 30, 29 / 30, 96, false, "29 of 30 XP today, 96 percent of your daily goal."],
        [30, 30, 1, 100, true, "Goal reached: 30 of 30 XP today."],
        [45, 30, 1, 100, true, "Goal reached: 45 of 30 XP today."],
        [1, 10, 0.1, 10, false, "1 of 10 XP today, 10 percent of your daily goal."],
        [7, 10, 0.7, 70, false, "7 of 10 XP today, 70 percent of your daily goal."],
        [19, 20, 0.95, 95, false, "19 of 20 XP today, 95 percent of your daily goal."],
        [29, 50, 0.58, 58, false, "29 of 50 XP today, 58 percent of your daily goal."],
        [50, 50, 1, 100, true, "Goal reached: 50 of 50 XP today."],
    ])("xp %i with the goal %i", (xp, goal, share, percent, reached, words) => {
        const ring = goalRing(xp, goal);
        expect(ring.share).toBeCloseTo(share, 10);
        expect(ring.percent).toBe(percent);
        expect(ring.reached).toBe(reached);
        expect(ring.words).toBe(words);
    });

    it.each(DAILY_GOALS)("for the goal %i: 100 percent only when the goal is reached", (goal) => {
        let last = 0;
        for (let xp = 0; xp <= goal + 5; xp += 1) {
            const ring = goalRing(xp, goal);
            expect(ring.percent === 100).toBe(xp >= goal);
            expect(ring.reached).toBe(xp >= goal);
            expect(ring.share).toBeLessThanOrEqual(1);
            expect(ring.percent).toBeGreaterThanOrEqual(last);
            last = ring.percent;
        }
    });
});
