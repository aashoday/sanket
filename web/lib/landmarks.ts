import type {
    HandLandmarkerResult,
    HolisticLandmarkerResult,
    NormalizedLandmark,
    PoseLandmarkerResult,
} from "@mediapipe/tasks-vision";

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

// Pose indices of the wrists (MediaPipe Pose: 15 = subject's left, 16 = subject's right).
const POSE_LEFT_WRIST = 15;
const POSE_RIGHT_WRIST = 16;

type Hand = NormalizedLandmark[];

function wristDistance(hand: Hand, wrist: NormalizedLandmark, aspect: number): number {
    // x is scaled by the aspect, so that one unit of x and of y are the same length.
    return Math.hypot((hand[0].x - wrist.x) * aspect, hand[0].y - wrist.y);
}

/**
 * Decide which detected hand is the subject's left and which is the right.
 *
 * Uses the distance from each hand's wrist to the pose wrists, not the
 * handedness label. The label assumes a mirrored image, so it would be wrong
 * for unmirrored frames. Without a pose, hands are dropped.
 */
export function assignHands(
    pose: NormalizedLandmark[] | undefined,
    hands: Hand[],
    aspect: number,
): { left?: Hand; right?: Hand } {
    if (!pose?.length || hands.length === 0) return {};
    if (pose.length !== 33) throw new Error(`pose has ${pose.length} points, expected 33`);
    const leftWrist = pose[POSE_LEFT_WRIST];
    const rightWrist = pose[POSE_RIGHT_WRIST];

    if (hands.length === 1) {
        const [only] = hands;
        return wristDistance(only, leftWrist, aspect) <= wristDistance(only, rightWrist, aspect)
            ? { left: only }
            : { right: only };
    }
    const [a, b] = hands;
    const straight = wristDistance(a, leftWrist, aspect) + wristDistance(b, rightWrist, aspect);
    const swapped = wristDistance(a, rightWrist, aspect) + wristDistance(b, leftWrist, aspect);
    return straight <= swapped ? { left: a, right: b } : { left: b, right: a };
}

/** Same output as `frameArrays`, built from Pose Landmarker + Hand Landmarker results. */
export function frameArraysFromPoseHands(
    poseResult: Pick<PoseLandmarkerResult, "landmarks">,
    handResult: Pick<HandLandmarkerResult, "landmarks">,
    aspect: number,
): FrameArrays {
    const pose = poseResult.landmarks[0];
    const { left, right } = assignHands(pose, handResult.landmarks, aspect);
    return frameArrays(
        {
            poseLandmarks: pose ? [pose] : [],
            leftHandLandmarks: left ? [left] : [],
            rightHandLandmarks: right ? [right] : [],
        },
        aspect,
    );
}
