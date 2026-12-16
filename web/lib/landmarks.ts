import type { HolisticLandmarkerResult } from "@mediapipe/tasks-vision";

export const NUM_LANDMARKS = 75;

// Same order and offsets as src/sanket/landmarks.py.
const REGIONS = [
    { key: "poseLandmarks", start: 0, length: 33 },
    { key: "leftHandLandmarks", start: 33, length: 21 },
    { key: "rightHandLandmarks", start: 54, length: 21 },
] as const;

export type FrameArrays = {
    points: number[][];
    mask: boolean[];
};

/**
 * Convert one HolisticLandmarker result into 75 points and a mask.
 *
 * `aspect` is video width / height. x and z are multiplied by it, as in
 * `frame_arrays` in src/sanket/extraction.py.
 */
export function frameArrays(
    result: Pick<HolisticLandmarkerResult, (typeof REGIONS)[number]["key"]>,
    aspect: number,
): FrameArrays {
    const points = Array.from({ length: NUM_LANDMARKS }, () => [0, 0, 0]);
    const mask = new Array<boolean>(NUM_LANDMARKS).fill(false);

    for (const { key, start, length } of REGIONS) {
        const found = result[key][0];
        if (!found?.length) continue;
        if (found.length !== length) {
            throw new Error(`${key} has ${found.length} points, expected ${length}`);
        }
        found.forEach((p, i) => {
            points[start + i] = [p.x * aspect, p.y, p.z * aspect];
            mask[start + i] = true;
        });
    }
    return { points, mask };
}
