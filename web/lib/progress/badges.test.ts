import { describe, expect, it } from "vitest";

import { BADGES, awardBadges } from "@/lib/progress/badges";
import { addDays } from "@/lib/progress/day";
import { createInitialState, progressSchema, type ProgressState } from "@/lib/progress/state";

const TODAY = "2026-12-20";
const UNITS = [
    { id: "greetings", title: "Greetings", lessons: ["greetings-1", "greetings-2"] },
    { id: "family", title: "Family", lessons: ["family-1"] },
];

type Change = Partial<ProgressState>;
const slugs = (count: number) => Array.from({ length: count }, (_, i) => `sign-${i}`);

const lessons = (...ids: string[]): Change => ({
    lessons: Object.fromEntries(ids.map((id) => [id, TODAY])),
});
const signs = (learned: number): Change => ({
    signs: Object.fromEntries([
        ...slugs(learned).map((s) => [
            s,
            { firstSeen: TODAY, lastSeen: TODAY, correct: 1, box: 2 },
        ]),
        ["seen-only", { firstSeen: TODAY, lastSeen: TODAY, correct: 0, box: 1 }],
    ]),
});
const practice = (...outcomes: ("looks_like" | "does_not_look_like" | "not_sure")[]): Change => ({
    practice: Object.fromEntries(outcomes.map((outcome, i) => [`s-${i}`, { outcome, day: TODAY }])),
});
const half = (halfSpeedWatches: Record<string, number>): Change => ({
    counters: { halfSpeedWatches, viewsSeen: {} },
});
const views = (viewsSeen: Record<string, string[]>): Change => ({
    counters: { halfSpeedWatches: {}, viewsSeen },
});
const days = (count: number): Change => ({
    xp: count,
    xpByDay: Object.fromEntries(Array.from({ length: count }, (_, i) => [addDays(TODAY, -i), 1])),
});
const make = (change: Change): ProgressState => ({ ...createInitialState(), ...change });

describe("awardBadges", () => {
    it.each<[string, Change, Change, Change]>([
        ["first-lesson", {}, lessons("family-1"), lessons("family-1", "greetings-1")],
        [
            "greetings-done",
            lessons("greetings-1", "family-1"),
            lessons("greetings-1", "greetings-2"),
            lessons("greetings-1", "greetings-2", "family-1"),
        ],
        ["10-signs", signs(9), signs(10), signs(11)],
        ["25-signs", signs(24), signs(25), signs(26)],
        ["first-practice", {}, practice("not_sure"), practice("not_sure", "not_sure")],
        [
            "looks-like-it",
            practice("does_not_look_like", "not_sure"),
            practice("looks_like"),
            practice("looks_like", "looks_like"),
        ],
        ["slow-and-steady", half({ a: 4, b: 5 }), half({ a: 5, b: 5 }), half({ a: 11 })],
        [
            "every-angle",
            views({ a: ["front", "side"], b: ["signer"] }),
            views({ a: ["front", "side", "signer"] }),
            views({ a: ["front", "side", "signer"], b: ["front", "side", "signer"] }),
        ],
        ["7-day-streak", days(6), days(7), days(8)],
        ["30-day-streak", days(29), days(30), days(31)],
    ])("%s: not below, yes at and above the limit", (id, below, at, above) => {
        const has = (change: Change) => {
            const state = make(change);
            expect(progressSchema.safeParse(state).success).toBe(true);
            return Object.hasOwn(awardBadges(state, UNITS, TODAY).state.badges, id);
        };
        expect([below, at, above].map(has)).toEqual([false, true, true]);
    });

    it("gives a badge once and keeps its first day", () => {
        const first = awardBadges(make(lessons("greetings-1")), UNITS, TODAY);
        expect(first.earned.map((badge) => badge.id)).toEqual(["first-lesson"]);
        const second = awardBadges(first.state, UNITS, addDays(TODAY, 1));
        expect(second.earned).toEqual([]);
        expect(second.state).toBe(first.state);
    });

    it("never takes a badge away", () => {
        const { state } = awardBadges(make(days(7)), UNITS, TODAY);
        const later = awardBadges({ ...state, ...practice("not_sure") }, UNITS, addDays(TODAY, 9));
        expect(later.state.badges).toEqual({
            "7-day-streak": TODAY,
            "first-practice": addDays(TODAY, 9),
        });
    });

    it("gives nothing to a new learner, also with no units", () => {
        const state = createInitialState();
        expect(awardBadges(state, UNITS, TODAY)).toEqual({ state, earned: [] });
        expect(awardBadges(state, [], TODAY).earned).toEqual([]);
    });
});

describe("BADGES", () => {
    it("has 10 badges with different ids", () => {
        expect(new Set(BADGES.map((badge) => badge.id)).size).toBe(10);
    });
});
