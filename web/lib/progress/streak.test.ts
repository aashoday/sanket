import { describe, expect, it } from "vitest";

import { addDays, localDay } from "@/lib/progress/day";
import { createInitialState } from "@/lib/progress/state";
import { streakLength, weekRow } from "@/lib/progress/streak";
import { awardXp } from "@/lib/progress/xp";

/** `xpByDay` with 5 XP on each given day. */
const withXp = (...days: string[]) => Object.fromEntries(days.map((day) => [day, 5]));

describe("streakLength", () => {
    it.each<[string, string, string[], number]>([
        ["a new learner", "2026-12-20", [], 0],
        ["XP today only", "2026-12-20", ["2026-12-20"], 1],
        ["XP yesterday only, so the streak is still alive", "2026-12-20", ["2026-12-19"], 1],
        ["XP two days ago only, so a day was missed", "2026-12-20", ["2026-12-18"], 0],
        ["XP today and yesterday", "2026-12-20", ["2026-12-20", "2026-12-19"], 2],
        [
            "3 days up to yesterday, and no XP today yet",
            "2026-12-20",
            ["2026-12-19", "2026-12-18", "2026-12-17"],
            3,
        ],
        [
            "a missed day stops the count",
            "2026-12-20",
            ["2026-12-20", "2026-12-19", "2026-12-17", "2026-12-16"],
            2,
        ],
        [
            "days before a gap do not count when today has no XP",
            "2026-12-20",
            ["2026-12-18", "2026-12-17"],
            0,
        ],
        ["the end of a year", "2027-01-02", ["2027-01-02", "2027-01-01", "2026-12-31"], 3],
        ["a leap day", "2028-03-01", ["2028-03-01", "2028-02-29", "2028-02-28"], 3],
        ["no leap day in 2027", "2027-03-01", ["2027-03-01", "2027-02-28", "2027-02-27"], 3],
    ])("%s", (_name, today, days, expected) => {
        expect(streakLength(withXp(...days), today)).toBe(expected);
    });

    it("does not count a day with 0 XP", () => {
        expect(streakLength({ "2026-12-20": 0, "2026-12-19": 5 }, "2026-12-20")).toBe(1);
        expect(
            streakLength({ "2026-12-20": 5, "2026-12-19": 0, "2026-12-18": 5 }, "2026-12-20"),
        ).toBe(1);
    });

    it("counts a long streak", () => {
        const days = Array.from({ length: 400 }, (_, i) => {
            const date = new Date(Date.UTC(2026, 11, 20 - i));
            return date.toISOString().slice(0, 10);
        });
        expect(streakLength(withXp(...days), "2026-12-20")).toBe(400);
    });

    it("starts again from 1 after a missed day, and never takes XP away", () => {
        let state = createInitialState();
        for (const day of ["2026-12-15", "2026-12-16", "2026-12-17"]) {
            state = awardXp(state, { type: "review" }, day).state;
        }
        expect(streakLength(state.xpByDay, "2026-12-17")).toBe(3);
        // 18 and 19 are missed. On 20 the streak is 0 until the learner earns XP.
        expect(streakLength(state.xpByDay, "2026-12-20")).toBe(0);
        state = awardXp(state, { type: "review" }, "2026-12-20").state;
        expect(streakLength(state.xpByDay, "2026-12-20")).toBe(1);
        expect(state.xp).toBe(4);
    });

    it("changes the day at local midnight (Asia/Kolkata)", () => {
        const zone = "Asia/Kolkata";
        const before = localDay(new Date("2026-12-20T18:29:59Z"), zone);
        const after = localDay(new Date("2026-12-20T18:30:00Z"), zone);
        let state = awardXp(createInitialState(), { type: "review" }, before).state;
        expect(Object.keys(state.xpByDay)).toEqual(["2026-12-20"]);
        expect(streakLength(state.xpByDay, after)).toBe(1);
        state = awardXp(state, { type: "review" }, after).state;
        expect(Object.keys(state.xpByDay)).toEqual(["2026-12-20", "2026-12-21"]);
        expect(streakLength(state.xpByDay, after)).toBe(2);
    });

    it("is 0 on the first day, and 1 after the first XP", () => {
        const first = createInitialState();
        expect(streakLength(first.xpByDay, "2026-12-20")).toBe(0);
        const next = awardXp(first, { type: "lesson_complete" }, "2026-12-20").state;
        expect(streakLength(next.xpByDay, "2026-12-20")).toBe(1);
    });
});

describe("weekRow", () => {
    // 2026-12-21 is a Monday. 2026-12-27 is a Sunday.
    const marks = (row: ReturnType<typeof weekRow>) => row.map((entry) => entry.mark);

    it("shows a tick, a dashed circle and a ring, with a label for each day", () => {
        const row = weekRow({ "2026-12-21": 12, "2026-12-23": 4 }, "2026-12-23");
        expect(row.map((entry) => entry.day)).toEqual([
            "2026-12-21",
            "2026-12-22",
            "2026-12-23",
            "2026-12-24",
            "2026-12-25",
            "2026-12-26",
            "2026-12-27",
        ]);
        expect(marks(row)).toEqual([
            "tick",
            "dashed",
            "ring",
            "dashed",
            "dashed",
            "dashed",
            "dashed",
        ]);
        expect(row.map((entry) => entry.label)).toEqual([
            "Monday, 12 XP",
            "Tuesday, no XP",
            "Wednesday, today, 4 XP",
            "Thursday, not yet",
            "Friday, not yet",
            "Saturday, not yet",
            "Sunday, not yet",
        ]);
        expect(row[0].xp).toBe(12);
    });

    it("says that today has no XP yet", () => {
        const row = weekRow({}, "2026-12-23");
        expect(row[2].label).toBe("Wednesday, today, no XP yet");
        expect(row[2].mark).toBe("ring");
    });

    it("starts the week on Monday by default, so Sunday is the last day", () => {
        const row = weekRow({}, "2026-12-20");
        expect(row[0].day).toBe("2026-12-14");
        expect(row[6].day).toBe("2026-12-20");
        expect(row[6].mark).toBe("ring");
    });

    it("puts Monday first when today is Monday", () => {
        const row = weekRow({}, "2026-12-21");
        expect(row[0].day).toBe("2026-12-21");
        expect(row[0].mark).toBe("ring");
    });

    it("can start the week on Sunday", () => {
        const row = weekRow({}, "2026-12-20", 0);
        expect(row[0].day).toBe("2026-12-20");
        expect(row[0].label).toBe("Sunday, today, no XP yet");
        expect(row[6].day).toBe("2026-12-26");
    });

    it("works across the end of a year", () => {
        const row = weekRow({ "2026-12-31": 3 }, "2027-01-01");
        expect(row[0].day).toBe("2026-12-28");
        expect(row[6].day).toBe("2027-01-03");
        expect(row[3].mark).toBe("tick");
        expect(row[4].label).toBe("Friday, today, no XP yet");
    });

    it("always has 7 days in order, with one ring", () => {
        for (let offset = 0; offset < 14; offset += 1) {
            const today = new Date(Date.UTC(2028, 1, 20 + offset)).toISOString().slice(0, 10);
            const row = weekRow({}, today);
            expect(row).toHaveLength(7);
            expect(marks(row).filter((mark) => mark === "ring")).toHaveLength(1);
            row.slice(1).forEach((entry, index) => {
                expect(entry.day).toBe(addDays(row[index].day, 1));
            });
        }
    });
});
