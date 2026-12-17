import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { LEFT_SHOULDER, RIGHT_SHOULDER, median, normalize, type Landmarks } from "./normalize";

type GoldenVector = {
    label: string;
    frames: number;
    landmarks: number[][][];
    mask: number[][];
    expected: number[][][];
};

// Made by scripts/make_normalize_golden.py from validation videos.
const golden: { decimals: number; vectors: GoldenVector[] } = JSON.parse(
    readFileSync(new URL("./fixtures/normalize-golden.json", import.meta.url), "utf-8"),
);

const TOLERANCE = 1e-5;

/** One frame of 75 found points at (0.5, 0.5, 0.1), with the shoulders as given. */
function frame(left: number[], right: number[]): number[][] {
    const points = Array.from({ length: 75 }, () => [0.5, 0.5, 0.1]);
    points[LEFT_SHOULDER] = left;
    points[RIGHT_SHOULDER] = right;
    return points;
}

function video(frames: number[][][]): Landmarks {
    return { points: frames, mask: frames.map(() => new Array<boolean>(75).fill(true)) };
}

describe("median", () => {
    it("takes the middle value for an odd count", () => {
        expect(median([3, 1, 2])).toBe(2);
    });

    it("averages the two middle values for an even count, like np.median", () => {
        expect(median([4, 1, 3, 2])).toBe(2.5);
    });

    it("does not change its input", () => {
        const values = [3, 1, 2];
        median(values);
        expect(values).toEqual([3, 1, 2]);
    });

    it("rejects an empty list", () => {
        expect(() => median([])).toThrow("median of an empty list");
    });
});

describe("normalize", () => {
    it("centres x and y on the shoulders and scales x, y and z by their width", () => {
        const result = normalize(video([frame([0.4, 0.5, 0.1], [0.6, 0.5, 0.1])]));

        expect(result.points[0][LEFT_SHOULDER][0]).toBeCloseTo(-0.5);
        expect(result.points[0][RIGHT_SHOULDER][0]).toBeCloseTo(0.5);
        expect(result.points[0][LEFT_SHOULDER][1]).toBeCloseTo(0);
        expect(result.points[0][LEFT_SHOULDER][2]).toBeCloseTo(0.5); // only scaled
    });

    it("uses the medians over the frames with both shoulders", () => {
        // Widths 0.2, 0.4 and 1.0: the median is 0.4. A mean would give 0.533.
        const input = video([
            frame([0.4, 0.5, 0], [0.6, 0.5, 0]),
            frame([0.3, 0.5, 0], [0.7, 0.5, 0]),
            frame([0, 0.5, 0], [1, 0.5, 0]),
            frame([0.5, 0.5, 0], [0.5, 0.5, 0]),
        ]);
        input.mask[3][RIGHT_SHOULDER] = false; // this frame is not used
        input.points[3][RIGHT_SHOULDER] = [0, 0, 0];

        const result = normalize(input);

        expect(result.points[1][RIGHT_SHOULDER][0]).toBeCloseTo(0.2 / 0.4);
        expect(result.points[3][LEFT_SHOULDER][0]).toBeCloseTo(0); // still normalised
    });

    it("keeps missing points at 0 and copies the mask", () => {
        const input = video([frame([0.4, 0.5, 0.1], [0.6, 0.5, 0.1])]);
        input.mask[0][40] = false;
        input.points[0][40] = [0, 0, 0];

        const result = normalize(input);

        expect(result.points[0][40]).toEqual([0, 0, 0]);
        expect(result.mask).toEqual(input.mask);
        expect(result.mask[0]).not.toBe(input.mask[0]);
    });

    it("does not change its input", () => {
        const input = video([frame([0.4, 0.5, 0.1], [0.6, 0.5, 0.1])]);
        const copy = structuredClone(input);

        normalize(input);

        expect(input).toEqual(copy);
    });

    it("fails when no frame has both shoulders", () => {
        const input = video([frame([0.4, 0.5, 0], [0.6, 0.5, 0])]);
        input.mask[0][LEFT_SHOULDER] = false;

        expect(() => normalize(input)).toThrow(
            "cannot normalise: no frame has both shoulders detected",
        );
    });

    it("fails when the shoulder width is too small", () => {
        const input = video([frame([0.5, 0.5, 0], [0.5, 0.5, 0])]);

        expect(() => normalize(input)).toThrow(/cannot normalise: shoulder width .* is too small/);
    });
});

describe("normalize on the golden vectors from Python", () => {
    it("has vectors", () => {
        expect(golden.vectors.length).toBeGreaterThan(0);
    });

    it.each(golden.vectors.map((vector) => [vector.label, vector] as const))(
        "matches Python for %s",
        (_, vector) => {
            const mask = vector.mask.map((frame) => frame.map(Boolean));
            const result = normalize({ points: vector.landmarks, mask });

            expect(result.points).toHaveLength(vector.frames);
            let largest = 0;
            result.points.forEach((frame, f) =>
                frame.forEach((point, i) =>
                    point.forEach((value, c) => {
                        largest = Math.max(largest, Math.abs(value - vector.expected[f][i][c]));
                    }),
                ),
            );
            expect(largest).toBeLessThanOrEqual(TOLERANCE);
            expect(result.mask).toEqual(mask);
        },
    );
});
