import { describe, expect, it } from "vitest";
import { seededRandom } from "@/lib/lesson/random";
import { answerReview, planReview, REVIEW_SIZE } from "./review-session";
import { createInitialState } from "./state";
import { XP } from "./xp";

const COURSE = ["a", "b", "c", "d", "e", "f", "g", "h"];

describe("planReview", () => {
    it("asks the most overdue signs first, at most REVIEW_SIZE", () => {
        const due = ["h", "g", "f", "e", "d", "c", "b"];
        const plan = planReview(due, COURSE, seededRandom(1));
        expect(plan.map(({ sign }) => sign)).toEqual(due.slice(0, REVIEW_SIZE));
        expect(planReview(due, COURSE, seededRandom(1), 2)).toHaveLength(2);
        expect(planReview(due, COURSE, seededRandom(1), -1)).toEqual([]);
    });

    it("gives each sign 4 different words, with the right one among them", () => {
        for (const question of planReview(["a", "b", "c"], COURSE, seededRandom(4))) {
            expect(question.kind).toBe("which-sign");
            expect(question.options).toHaveLength(4);
            expect(new Set(question.options).size).toBe(4);
            expect(question.options).toContain(question.sign);
            for (const option of question.options) expect(COURSE).toContain(option);
        }
    });

    it("leaves out a sign that is no longer in the course", () => {
        expect(planReview(["gone", "a"], COURSE, seededRandom(2)).map(({ sign }) => sign)).toEqual([
            "a",
        ]);
    });

    it("leaves out the signs that are not in the course before it takes the first ones", () => {
        const due = ["x1", "x2", "x3", "x4", "x5", "a", "b"];
        expect(planReview(due, COURSE, seededRandom(5)).map(({ sign }) => sign)).toEqual([
            "a",
            "b",
        ]);
    });

    it("works with a small course", () => {
        const [question] = planReview(["a"], ["a", "b"], seededRandom(3));
        expect([...question.options].sort()).toEqual(["a", "b"]);
    });

    it("is the same for the same random numbers", () => {
        expect(planReview(["a", "b"], COURSE, seededRandom(9))).toEqual(
            planReview(["a", "b"], COURSE, seededRandom(9)),
        );
    });
});

describe("answerReview", () => {
    const day = "2026-12-27";
    const before = {
        ...createInitialState(),
        signs: { a: { firstSeen: "2026-12-20", lastSeen: "2026-12-25", correct: 1, box: 2 } },
    };

    it("moves a right sign up a box and gives the review XP", () => {
        const { state, earned } = answerReview(before, "a", true, day);
        expect(earned).toBe(XP.reviewSign);
        expect(state.xp).toBe(XP.reviewSign);
        expect(state.xpByDay[day]).toBe(XP.reviewSign);
        expect(state.signs.a).toEqual({
            firstSeen: "2026-12-20",
            lastSeen: day,
            correct: 2,
            box: 3,
        });
    });

    it("sends a wrong sign back to box 1, and still gives the XP", () => {
        const { state, earned } = answerReview(before, "a", false, day);
        expect(earned).toBe(XP.reviewSign);
        expect(state.signs.a).toMatchObject({ correct: 1, box: 1, lastSeen: day });
    });

    it("does not change the old state", () => {
        answerReview(before, "a", true, day);
        expect(before.xp).toBe(0);
        expect(before.signs.a.box).toBe(2);
    });
});
