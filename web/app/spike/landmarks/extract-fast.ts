import type { FrameArrays } from "@/lib/landmarks";

import { waitFor } from "./extract-video";
import { FastExtractor, type Delegate, type PoseModel } from "./fast-client";

/** Run Pose + Hand Landmarker over every frame of a video file, seeking so that none is dropped. */
export async function extractVideoFast(
    video: HTMLVideoElement,
    file: File,
    fps: number,
    delegate: Delegate,
    poseModel: PoseModel,
    onProgress: (message: string) => void,
) {
    // Timestamps are whole milliseconds and must increase, so 1000 fps is the limit.
    if (!(fps > 0 && fps <= 1000)) {
        throw new Error(`fps must be above 0 and at most 1000, got ${fps}`);
    }
    // A new extractor per video, so tracking does not carry over.
    const { extractor, loadMs } = await FastExtractor.load(delegate, poseModel);
    const url = URL.createObjectURL(file);
    try {
        const loaded = waitFor(video, "loadeddata");
        video.src = url;
        await loaded;

        const total = Math.round(video.duration * fps);
        const frames: FrameArrays[] = [];
        let poseMs = 0;
        let handMs = 0;
        let roundTripMs = 0;
        for (let i = 0; i < total; i++) {
            const seeked = waitFor(video, "seeked");
            video.currentTime = (i + 0.5) / fps;
            await seeked;

            const start = performance.now();
            const bitmap = await createImageBitmap(video);
            const result = await extractor.frame(bitmap, Math.floor((i * 1000) / fps));
            roundTripMs += performance.now() - start;
            poseMs += result.poseMs;
            handMs += result.handMs;
            frames.push({ points: result.points, mask: result.mask });
            onProgress(`Frame ${i + 1}/${total}`);
        }
        if (!frames.length) throw new Error("No frames could be read");
        return { frames, poseMs, handMs, roundTripMs, loadMs };
    } finally {
        extractor.close();
        URL.revokeObjectURL(url);
    }
}
