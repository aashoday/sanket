import { describe, expect, it, vi } from "vitest";

import { FramePicker, gapStats, pickFrames, scheduleTimes } from "@/lib/capture/schedule";

/** Frame times from 0 at a steady rate, for `seconds`. */
const steady = (fps: number, seconds = 3.1) =>
    Array.from({ length: Math.floor(fps * seconds) }, (_, i) => (i * 1000) / fps);

const pickedTimes = (times: number[], start = 0, durationMs?: number) =>
    pickFrames(times, start, { durationMs }).map((pick) => pick.time);

describe("scheduleTimes", () => {
    it("gives one time every 200 ms for 3 seconds", () => {
        expect(scheduleTimes(1000)).toEqual([
            1000, 1200, 1400, 1600, 1800, 2000, 2200, 2400, 2600, 2800, 3000, 3200, 3400, 3600,
            3800,
        ]);
    });
    it("rejects an interval of 0", () => {
        expect(() => scheduleTimes(0, { intervalMs: 0 })).toThrow(RangeError);
    });
});

describe("pickFrames", () => {
    it.each<[string, number[], (number | null)[]]>([
        ["a steady 5 fps", [0, 200, 400, 600, 800], [0, 200, 400, 600, 800]],
        [
            "an uneven rate: the nearest frame wins, and the earlier one on a tie",
            [10, 150, 230, 390, 410, 590, 640, 830],
            [10, 230, 390, 590, 830],
        ],
        [
            "a long gap leaves the times in it missing",
            [0, 40, 80, 560, 600, 640, 800],
            [0, null, null, 600, 800],
        ],
        ["missing frames at the start", [250, 400, 600, 800], [null, 250, 400, 600, 800]],
        ["missing frames at the end", [0, 200, 400], [0, 200, 400, null, null]],
        [
            "a frame half an interval from two times goes to the later one",
            [100, 300, 500, 700, 900],
            [null, 100, 300, 500, 700],
        ],
        [
            "a frame before the start is not used",
            [-150, 0, 200, 400, 600, 800],
            [0, 200, 400, 600, 800],
        ],
        [
            "a frame just after the end can be the last one",
            [0, 200, 400, 600, 890],
            [0, 200, 400, 600, 890],
        ],
        ["no frames at all", [], [null, null, null, null, null]],
    ])("%s", (_, times, expected) => {
        expect(pickedTimes(times, 0, 1000)).toEqual(expected);
    });

    it.each([
        ["25 fps", 25, 0],
        ["30 fps", 30, 1000 / 60],
        ["60 fps", 60, 1000 / 120],
    ])("at %s, all 15 times get a frame close to them", (_, fps, maxOffset) => {
        const picks = pickFrames(steady(fps), 0);
        expect(picks).toHaveLength(15);
        for (const pick of picks) {
            expect(pick.time).not.toBeNull();
            expect(Math.abs((pick.time ?? Infinity) - pick.target)).toBeLessThanOrEqual(
                maxOffset + 1e-9,
            );
        }
    });

    it("at 5 fps, a camera that runs a little late still gets every time", () => {
        const times = steady(5).map((time) => time + 30);
        expect(pickedTimes(times)).toEqual(times.slice(0, 15));
    });

    it("never uses a frame twice", () => {
        const picks = pickFrames(steady(4.5), 0).flatMap((pick) =>
            pick.item === null ? [] : [pick.item],
        );
        expect(new Set(picks).size).toBe(picks.length);
    });

    it("starts at any time", () => {
        expect(pickedTimes([5000, 5200, 5410, 5600, 5800], 5000, 1000)).toEqual([
            5000, 5200, 5410, 5600, 5800,
        ]);
    });

    it("rejects times that do not go up", () => {
        expect(() => pickFrames([0, 200, 200], 0)).toThrow(RangeError);
    });
});

describe("FramePicker", () => {
    it("copies a frame only when it is the nearest so far, and drops replaced copies", () => {
        const drop = vi.fn();
        const take = vi.fn((name: string) => name);
        const picker = new FramePicker<string>(0, { durationMs: 400 }, drop);
        // Time 0: 10 (copied), 60 (further, not copied). Time 200: 150 (copied), 190 (nearer).
        for (const [time, name] of [
            [10, "a"],
            [60, "b"],
            [150, "c"],
            [190, "d"],
        ] as const) {
            picker.offer(time, () => take(name));
        }
        expect(picker.complete).toBe(false);
        picker.offer(300, () => take("e"));
        expect(picker.complete).toBe(true);
        expect(picker.finish().map((pick) => pick.item)).toEqual(["a", "d"]);
        expect(take.mock.calls.map(([name]) => name)).toEqual(["a", "c", "d"]);
        expect(drop.mock.calls).toEqual([["c"]]);
    });

    it("ignores a frame whose time is not after the last one", () => {
        const picker = new FramePicker<number>(0, { durationMs: 200 });
        picker.offer(50, () => 1);
        picker.offer(10, () => 2);
        expect(picker.finish()).toEqual([{ target: 0, time: 50, item: 1 }]);
    });
});

describe("gapStats", () => {
    it("measures the gaps between picked frames that follow each other", () => {
        const picks = pickFrames([0, 40, 80, 560, 600, 640, 830], 0, { durationMs: 1000 });
        expect(gapStats(picks)).toEqual({
            picked: 3,
            missing: 2,
            meanGap: 415,
            minGap: 230,
            maxGap: 600,
            maxOffset: 30,
        });
    });
    it("has no gaps with fewer than 2 frames", () => {
        const stats = gapStats(pickFrames([0], 0, { durationMs: 400 }));
        expect(stats).toMatchObject({
            picked: 1,
            missing: 1,
            meanGap: null,
            maxGap: null,
            maxOffset: 0,
        });
    });
});
