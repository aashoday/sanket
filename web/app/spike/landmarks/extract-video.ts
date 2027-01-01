import { FilesetResolver, HolisticLandmarker } from "@mediapipe/tasks-vision";
import { frameArrays, type FrameArrays } from "@/lib/landmarks";
import { folder } from "../../../lib/practice/address.mjs";

export type Delegate = "CPU" | "GPU";

export function waitFor(video: HTMLVideoElement, name: "loadeddata" | "seeked") {
    return new Promise<void>((resolve, reject) => {
        const settle = (event: Event) => {
            video.removeEventListener(name, settle);
            video.removeEventListener("error", settle);
            if (event.type === "error") reject(new Error("Cannot play this video"));
            else resolve();
        };
        video.addEventListener(name, settle);
        video.addEventListener("error", settle);
    });
}

export async function createLandmarker(delegate: Delegate) {
    const wasm = await FilesetResolver.forVisionTasks(`/${folder("wasm")}`);
    return HolisticLandmarker.createFromOptions(wasm, {
        baseOptions: { modelAssetPath: "/models/holistic_landmarker.task", delegate },
        runningMode: "VIDEO",
    });
}

/** Run MediaPipe over every frame of a video file, seeking so that none is dropped. */
export async function extractVideo(
    video: HTMLVideoElement,
    file: File,
    fps: number,
    delegate: Delegate,
    onProgress: (message: string) => void,
) {
    // A new landmarker per video, so tracking does not carry over.
    const landmarker = await createLandmarker(delegate);
    const url = URL.createObjectURL(file);
    try {
        const loaded = waitFor(video, "loadeddata");
        video.src = url;
        await loaded;

        const total = Math.round(video.duration * fps);
        const frames: FrameArrays[] = [];
        let detectMs = 0;
        for (let i = 0; i < total; i++) {
            const seeked = waitFor(video, "seeked");
            video.currentTime = (i + 0.5) / fps;
            await seeked;

            const start = performance.now();
            const result = landmarker.detectForVideo(video, Math.floor((i * 1000) / fps));
            detectMs += performance.now() - start;
            frames.push(frameArrays(result, video.videoWidth / video.videoHeight));
            onProgress(`Frame ${i + 1}/${total}`);
        }
        if (!frames.length) throw new Error("No frames could be read");
        return { frames, detectMs };
    } finally {
        landmarker.close();
        URL.revokeObjectURL(url);
    }
}
