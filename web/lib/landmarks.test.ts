import { describe, expect, it } from "vitest";

import { frameArrays } from "./landmarks";

const point = { x: 0.5, y: 0.25, z: -0.1, visibility: 1 };
const region = (length: number) => [Array.from({ length }, () => point)];
const empty = { poseLandmarks: [], leftHandLandmarks: [], rightHandLandmarks: [] };

describe("frameArrays", () => {
    it("returns zeros and a false mask when nothing is detected", () => {
        const { points, mask } = frameArrays(empty, 2);

        expect(points).toHaveLength(75);
        expect(points.flat().every((value) => value === 0)).toBe(true);
        expect(mask.every((value) => !value)).toBe(true);
    });

    it("scales x and z by the aspect ratio", () => {
        const { points } = frameArrays({ ...empty, poseLandmarks: region(33) }, 2);

        expect(points[0]).toEqual([1, 0.25, -0.2]);
    });

    it("puts each region at its offset", () => {
        const { mask } = frameArrays({ ...empty, rightHandLandmarks: region(21) }, 1);

        expect(mask.indexOf(true)).toBe(54);
        expect(mask.filter(Boolean)).toHaveLength(21);
    });

    it("rejects a region with the wrong number of points", () => {
        expect(() => frameArrays({ ...empty, leftHandLandmarks: region(20) }, 1)).toThrow(
            "leftHandLandmarks has 20 points, expected 21",
        );
    });
});
