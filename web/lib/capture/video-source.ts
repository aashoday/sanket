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
        watch(onFrame) {
            let stopped = false;
            if (typeof video.requestVideoFrameCallback === "function") {
                // The time the camera took the frame, when the browser gives it.
                let id = 0;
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
            // Older browsers: check for a new frame at each screen refresh.
            let id = 0;
            let lastTime = -1;
            const next = () => {
                if (stopped) return;
                if (video.currentTime !== lastTime) {
                    lastTime = video.currentTime;
                    onFrame(performance.now());
                }
                id = requestAnimationFrame(next);
            };
            id = requestAnimationFrame(next);
            return () => {
                stopped = true;
                cancelAnimationFrame(id);
            };
        },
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
            video.pause();
            video.srcObject = null;
        },
    };
}
