import { describe, expect, it } from "vitest";

import { advance, LOADING, nextState, REPEAT_GAP, type PlayerState } from "./state";

const at = (status: "ready" | "playing" | "paused" | "ended"): PlayerState => ({ status });
const failed: PlayerState = { status: "error", reason: "load-failed" };

describe("nextState", () => {
    it.each([
        ["starts by itself", LOADING, { type: "loaded", play: true }, at("playing")],
        ["waits for the learner", LOADING, { type: "loaded", play: false }, at("ready")],
        ["plays", at("ready"), { type: "play" }, at("playing")],
        ["pauses", at("playing"), { type: "pause" }, at("paused")],
        ["goes on after a pause", at("paused"), { type: "play" }, at("playing")],
        ["ends", at("playing"), { type: "end" }, at("ended")],
        ["plays again after the end", at("ended"), { type: "play" }, at("playing")],
        ["loads again after an error", failed, { type: "load" }, LOADING],
    ] as const)("%s", (_name, state, event, next) => {
        expect(nextState(state, event)).toEqual(next);
    });

    it.each([LOADING, at("ready"), at("playing"), at("paused"), at("ended")])(
        "can fail when it is $status",
        (state) => {
            expect(nextState(state, { type: "fail", reason: "no-webgl" })).toEqual({
                status: "error",
                reason: "no-webgl",
            });
        },
    );

    it.each([
        ["play after an error", failed, { type: "play" }],
        ["a file that comes after an error", failed, { type: "loaded", play: true }],
        ["pause before it plays", at("ready"), { type: "pause" }],
        ["pause after the end", at("ended"), { type: "pause" }],
        ["the end while it is paused", at("paused"), { type: "end" }],
    ] as const)("ignores %s", (_name, state, event) => {
        expect(nextState(state, event)).toBe(state);
    });
});

describe("a choice while it loads", () => {
    const loaded = (state: PlayerState, play: boolean) =>
        nextState(state, { type: "loaded", play });

    it("does not start by itself after a pause", () => {
        const paused = nextState(LOADING, { type: "pause" });
        expect(paused.status).toBe("loading");
        expect(loaded(paused, true)).toEqual(at("ready"));
    });

    it("starts after a play, also with reduced motion", () => {
        expect(loaded(nextState(LOADING, { type: "play" }), false)).toEqual(at("playing"));
    });

    it("follows the last choice, and forgets it for the next sign", () => {
        const paused = nextState(nextState(LOADING, { type: "play" }), { type: "pause" });
        expect(loaded(paused, true)).toEqual(at("ready"));
        expect(loaded(nextState(paused, { type: "load" }), true)).toEqual(at("playing"));
    });
});

describe("advance", () => {
    const once = { duration: 2, speed: 1, loop: false };
    const repeat = { duration: 2, speed: 1, loop: true };

    it("moves by the time that passed", () => {
        expect(advance(0.5, 0.25, once)).toEqual({ time: 0.75, plays: 0 });
    });

    it("moves half as far at half speed", () => {
        expect(advance(0.5, 0.5, { ...once, speed: 0.5 })).toEqual({ time: 0.75, plays: 0 });
    });

    it("stops at the end and counts the play once", () => {
        expect(advance(1.75, 0.5, once)).toEqual({ time: 2, plays: 1 });
        expect(advance(2, 0.5, once)).toEqual({ time: 2, plays: 0 });
    });

    it("rests before it repeats, and counts each play once", () => {
        expect(advance(1.75, 0.5, repeat)).toEqual({ time: 2.25, plays: 1 });
        expect(advance(2.25, 0.125, repeat)).toEqual({ time: 2.375, plays: 0 });
        expect(advance(2.25, REPEAT_GAP, repeat)).toEqual({ time: 0, plays: 0 });
    });

    it("rests for the same time at half speed", () => {
        const slow = { ...repeat, speed: 0.5 };
        expect(advance(2, REPEAT_GAP - 0.125, slow).time).toBeGreaterThan(2);
        expect(advance(2, REPEAT_GAP, slow).time).toBe(0);
    });

    it("counts a play when one slow frame passes the end and the rest", () => {
        expect(advance(1.5, 5, repeat)).toEqual({ time: 0, plays: 1 });
    });
});
