import { describe, expect, it } from "vitest";

import { ms, repeatFrames } from "./measure";

describe("repeatFrames", () => {
    it("repeats the frames in order", () => {
        expect(repeatFrames([1, 2, 3], 7)).toEqual([1, 2, 3, 1, 2, 3, 1]);
    });

    it("rejects a video with no frames", () => {
        expect(() => repeatFrames([], 3)).toThrow("no frames");
    });
});

describe("ms", () => {
    it("keeps one decimal below 100 ms", () => {
        expect(ms(12.345)).toBe("12.3");
        expect(ms(1234.5)).toBe("1235");
    });
});
