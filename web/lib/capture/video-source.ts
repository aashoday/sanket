/** The browser side of the capture: the video element and its frames (issue #191). */

import { meanLuma } from "./brightness";
import type { FrameSource } from "./controller";

/** The preview is drawn this small for the "too dark" check. */
const LIGHT_SIZE = [32, 24] as const;

/** Show the stream in the video element and give its frames as canvas copies. */
export async function videoSource(
    video: HTMLVideoElement,
    stream: MediaStream,
): Promise<FrameSource<HTMLCanvasElement>> {
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    await video.play();
    const small = document.createElement("canvas");
    [small.width, small.height] = LIGHT_SIZE;
    const smallContext = small.getContext("2d", { willReadFrequently: true });

    return {
        watch: (onFrame) => watchFrames(video, onFrame),
        copy() {
            const canvas = document.createElement("canvas");
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            canvas.getContext("2d")?.drawImage(video, 0, 0);
            return canvas;
        },
        luma() {
            if (!smallContext || !video.videoWidth) return null;
            smallContext.drawImage(video, 0, 0, ...LIGHT_SIZE);
            return meanLuma(smallContext.getImageData(0, 0, ...LIGHT_SIZE).data);
        },
        detach() {
            // Leave the video alone if a newer stream already uses it.
            if (video.srcObject !== stream) return;
            video.pause();
            video.srcObject = null;
        },
    };
}

type FrameVideo = Pick<HTMLVideoElement, "requestVideoFrameCallback" | "cancelVideoFrameCallback"> &
    Partial<Pick<HTMLVideoElement, "getVideoPlaybackQuality">>;

/**
 * Call `onFrame` with the time of each new camera frame, until the returned function is
 * called. With `requestVideoFrameCallback`, the time is the capture time when the browser
 * gives it. Without it, a frame is new only when the count of presented frames goes up, so
 * a paused camera gives no frames even if the playback clock runs on.
 */
export function watchFrames(video: FrameVideo, onFrame: (time: number) => void): () => void {
    let stopped = false;
    let id = 0;
    if (typeof video.requestVideoFrameCallback === "function") {
        const next = (now: number, metadata: VideoFrameCallbackMetadata) => {
            if (stopped) return;
            onFrame(metadata.captureTime ?? now);
            id = video.requestVideoFrameCallback(next);
        };
        id = video.requestVideoFrameCallback(next);
        return () => {
            stopped = true;
            video.cancelVideoFrameCallback(id);
        };
    }
    const presented = () => video.getVideoPlaybackQuality?.().totalVideoFrames ?? 0;
    let count = presented();
    const next = (now: number) => {
        if (stopped) return;
        const latest = presented();
        if (latest > count) {
            count = latest;
            onFrame(now);
        }
        id = requestAnimationFrame(next);
    };
    id = requestAnimationFrame(next);
    return () => {
        stopped = true;
        cancelAnimationFrame(id);
    };
}
