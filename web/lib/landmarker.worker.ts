// Runs Pose Landmarker + Hand Landmarker off the main thread. Use it through
// `Landmarker` in lib/landmarker-client.ts, not directly.
import { FilesetResolver, HandLandmarker, PoseLandmarker } from "@mediapipe/tasks-vision";
import { frameArraysFromPoseHands } from "@/lib/landmarks";
import type { WorkerRequest, WorkerResponse } from "@/lib/landmarker-client";
import { folder, versioned } from "./practice/address.mjs";

const scope = self as unknown as {
    onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
    postMessage(message: WorkerResponse): void;
};

/**
 * Lower than the default of 0.5, to find more hands. On the validation videos it gave fewer wrong
 * results (docs/web/practice-rule.md, "In the browser").
 */
const HAND_LIMIT = 0.2;

let pose: PoseLandmarker | null = null;
let hands: HandLandmarker | null = null;

async function handle(request: WorkerRequest): Promise<WorkerResponse> {
    const { id } = request;
    if (request.type === "load") {
        pose?.close();
        hands?.close();
        const start = performance.now();
        const wasm = await FilesetResolver.forVisionTasks(`/${folder("wasm")}`);
        const { delegate, poseModel } = request;
        pose = await PoseLandmarker.createFromOptions(wasm, {
            baseOptions: {
                modelAssetPath: `/${versioned(`models/pose_landmarker_${poseModel}.task`)}`,
                delegate,
            },
            runningMode: "VIDEO",
            numPoses: 1,
        });
        hands = await HandLandmarker.createFromOptions(wasm, {
            baseOptions: {
                modelAssetPath: `/${versioned("models/hand_landmarker.task")}`,
                delegate,
            },
            runningMode: "VIDEO",
            numHands: 2,
            minHandDetectionConfidence: HAND_LIMIT,
            minHandPresenceConfidence: HAND_LIMIT,
            minTrackingConfidence: HAND_LIMIT,
        });
        return { id, ok: true, type: "load", loadMs: performance.now() - start };
    }

    const { bitmap, timestampMs } = request;
    try {
        if (!pose || !hands) throw new Error("models are not loaded");
        const poseStart = performance.now();
        const poseResult = pose.detectForVideo(bitmap, timestampMs);
        const handStart = performance.now();
        const handResult = hands.detectForVideo(bitmap, timestampMs);
        const handEnd = performance.now();
        // Frames come from the unmirrored video, never from the mirrored preview.
        const { points, mask } = frameArraysFromPoseHands(
            poseResult,
            handResult,
            bitmap.width / bitmap.height,
        );
        return {
            id,
            ok: true,
            type: "frame",
            points,
            mask,
            poseMs: handStart - poseStart,
            handMs: handEnd - handStart,
        };
    } finally {
        bitmap.close();
    }
}

scope.onmessage = (event) => {
    const { id } = event.data;
    handle(event.data).then(
        (response) => scope.postMessage(response),
        (error: unknown) =>
            scope.postMessage({
                id,
                ok: false,
                error: error instanceof Error ? error.message : String(error),
            }),
    );
};
