import { describe, expect, it } from "vitest";

import { TOO_DARK_LUMA, isTooDark, meanLuma } from "@/lib/capture/brightness";

/** RGBA pixels, one for each colour. */
const pixels = (...colours: [number, number, number][]) =>
    new Uint8ClampedArray(colours.flatMap(([r, g, b]) => [r, g, b, 255]));

describe("meanLuma", () => {
    it.each<[string, Uint8ClampedArray, number]>([
        ["black", pixels([0, 0, 0]), 0],
        ["white", pixels([255, 255, 255]), 255],
        ["pure green counts most", pixels([0, 255, 0]), 0.587 * 255],
        ["pure blue counts least", pixels([0, 0, 255]), 0.114 * 255],
        ["the mean of a black and a white pixel", pixels([0, 0, 0], [255, 255, 255]), 127.5],
    ])("%s", (_, rgba, luma) => {
        expect(meanLuma(rgba)).toBeCloseTo(luma, 6);
    });
    it("does not use the alpha", () => {
        expect(meanLuma([100, 100, 100, 0])).toBeCloseTo(100, 6);
    });
    it.each([[[]], [[1, 2, 3]]])("rejects %j", (rgba) => {
        expect(() => meanLuma(rgba)).toThrow(RangeError);
    });
});

describe("isTooDark", () => {
    it.each<[string, Uint8ClampedArray, boolean]>([
        ["a dark room", pixels([20, 18, 15]), true],
        [
            "just below the limit",
            pixels([TOO_DARK_LUMA - 1, TOO_DARK_LUMA - 1, TOO_DARK_LUMA - 1]),
            true,
        ],
        ["at the limit", pixels([TOO_DARK_LUMA, TOO_DARK_LUMA, TOO_DARK_LUMA]), false],
        ["a lit room", pixels([140, 120, 100]), false],
        ["a dark face against a bright window", pixels([10, 10, 10], [250, 250, 250]), false],
    ])("%s", (_, rgba, dark) => {
        expect(isTooDark(meanLuma(rgba))).toBe(dark);
    });
});
