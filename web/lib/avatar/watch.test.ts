import { describe, expect, it } from "vitest";

import { awardBadges } from "@/lib/progress/badges";
import { createInitialState } from "@/lib/progress/state";
import { changePlay, countPlay, type Play } from "./watch";

const START = createInitialState();
const front: Play = { slow: false, view: "front" };
const slowFront: Play = { slow: true, view: "front" };

describe("changePlay", () => {
    it.each([
        ["nothing", slowFront, { slow: true, view: "front" }, slowFront],
        ["to normal speed", slowFront, { slow: false, view: "front" }, front],
        ["to half speed, too late for this play", front, { slow: true, view: "front" }, front],
        ["the view", slowFront, { slow: true, view: "side" }, { slow: true, view: null }],
        [
            "the view back",
            { slow: false, view: null },
            { slow: false, view: "front" },
            { slow: false, view: null },
        ],
    ] as const)("changes %s", (_name, play, now, next) => {
        expect(changePlay(play, now)).toEqual(next);
    });
});

describe("countPlay", () => {
    it("counts each half-speed watch of a sign", () => {
        const once = countPlay(START, "hello", slowFront);
        const twice = countPlay(once, "hello", slowFront);
        expect(twice.counters.halfSpeedWatches).toEqual({ hello: 2 });
        expect(START.counters.halfSpeedWatches).toEqual({});
    });

    it("counts a view of a sign once", () => {
        const once = countPlay(START, "hello", front);
        expect(once.counters.viewsSeen).toEqual({ hello: ["front"] });
        expect(countPlay(once, "hello", front)).toBe(once);
        const side = countPlay(once, "hello", { slow: false, view: "side" });
        expect(side.counters.viewsSeen).toEqual({ hello: ["front", "side"] });
    });

    it("counts each sign alone", () => {
        const both = countPlay(countPlay(START, "hello", slowFront), "red", slowFront);
        expect(both.counters).toEqual({
            halfSpeedWatches: { hello: 1, red: 1 },
            viewsSeen: { hello: ["front"], red: ["front"] },
        });
    });

    it("adds nothing for a play at normal speed with a change of view", () => {
        expect(countPlay(START, "hello", { slow: false, view: null })).toBe(START);
    });

    it("gives the numbers that the badges need", () => {
        const earned = (state: typeof START) =>
            awardBadges(state, [], "2026-12-27").earned.map(({ id }) => id);
        let slow = START;
        for (let i = 0; i < 9; i++) slow = countPlay(slow, `sign-${i}`, slowFront);
        expect(earned(slow)).toEqual([]);
        expect(earned(countPlay(slow, "sign-0", slowFront))).toEqual(["slow-and-steady"]);

        let views = START;
        for (const view of ["front", "side"] as const) {
            views = countPlay(views, "hello", { slow: false, view });
        }
        // The third view of another sign does not help.
        expect(earned(countPlay(views, "red", { slow: false, view: "signer" }))).toEqual([]);
        expect(earned(countPlay(views, "hello", { slow: false, view: "signer" }))).toEqual([
            "every-angle",
        ]);
    });
});
