import { describe, expect, it } from "vitest";

import { assignHands, frameArrays, frameArraysFromPoseHands } from "./landmarks";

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

// Pose with both wrists at y = 0.5: left wrist (index 15) at x = 0.8, right (16) at x = 0.2.
const pose = Array.from({ length: 33 }, (_, i) => ({
    x: i === 15 ? 0.8 : i === 16 ? 0.2 : 0.5,
    y: 0.5,
    z: 0,
    visibility: 1,
}));
// A hand whose 21 points all sit at (x, 0.5), so its wrist is at x.
const handAt = (x: number) =>
    Array.from({ length: 21 }, () => ({ x, y: 0.5, z: 0, visibility: 1 }));

describe("assignHands", () => {
    it("gives a single hand to the nearer wrist", () => {
        const near = handAt(0.8);
        expect(assignHands(pose, [near], 1)).toEqual({ left: near });
        expect(assignHands(pose, [handAt(0.2)], 1)).toEqual({ right: expect.any(Array) });
    });

    it("pairs two hands by total wrist distance, whatever their order", () => {
        const nearRight = handAt(0.2);
        const nearLeft = handAt(0.8);
        // Straight pairing costs 0.6 + 0.6 = 1.2; swapped costs 0 + 0 = 0.
        expect(assignHands(pose, [nearRight, nearLeft], 1)).toEqual({
            left: nearLeft,
            right: nearRight,
        });
    });

    it("drops hands when there is no pose or no hand", () => {
        expect(assignHands(undefined, [handAt(0.8)], 1)).toEqual({});
        expect(assignHands([], [handAt(0.8)], 1)).toEqual({});
        expect(assignHands(pose, [], 1)).toEqual({});
    });

    it("rejects a pose with the wrong number of points", () => {
        expect(() => assignHands(pose.slice(0, 32), [handAt(0.8)], 1)).toThrow(
            "pose has 32 points, expected 33",
        );
    });
});

describe("frameArraysFromPoseHands", () => {
    it("fills pose and left-hand slots and scales x by the aspect", () => {
        const { points, mask } = frameArraysFromPoseHands(
            { landmarks: [pose] },
            { landmarks: [handAt(0.8)] },
            2,
        );

        expect(mask.filter(Boolean)).toHaveLength(33 + 21);
        expect(mask.slice(33, 54).every(Boolean)).toBe(true);
        expect(mask.slice(54).some(Boolean)).toBe(false);
        expect(points[15][0]).toBeCloseTo(1.6);
        expect(points[33][0]).toBeCloseTo(1.6);
    });

    it("returns an all-false mask when nothing is detected", () => {
        const { mask } = frameArraysFromPoseHands({ landmarks: [] }, { landmarks: [] }, 1);

        expect(mask.some(Boolean)).toBe(false);
    });

    it("drops the hands when no pose is detected", () => {
        const { points, mask } = frameArraysFromPoseHands(
            { landmarks: [] },
            { landmarks: [handAt(0.8)] },
            1,
        );

        expect(mask.some(Boolean)).toBe(false);
        expect(points.flat().every((value) => value === 0)).toBe(true);
    });
});

describe("assignHands with the frame aspect", () => {
    it("measures the wrist distance in the same units on both axes", () => {
        const point = (x: number, y: number) => ({ x, y, z: 0, visibility: 1 });
        const pose = Array.from({ length: 33 }, () => point(0, 0));
        pose[15] = point(0.65, 0.5);
        pose[16] = point(0.6, 0.69);
        const hand = Array.from({ length: 21 }, () => point(0.5, 0.5));
        expect(assignHands(pose, [hand], 1)).toEqual({ left: hand });
        expect(assignHands(pose, [hand], 1.78)).toEqual({ right: hand });
    });
});
