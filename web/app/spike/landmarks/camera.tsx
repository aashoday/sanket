"use client";

import { useEffect, useRef, useState } from "react";

import { frameArrays, type FrameArrays } from "@/lib/landmarks";

import { createLandmarker, type Delegate } from "./extract-video";
import { saveFrames } from "./report";

/** Wait for the next camera frame, or return early when recording is stopped. */
function nextFrame(video: HTMLVideoElement, signal: AbortSignal) {
    return new Promise<void>((resolve) => {
        const done = () => {
            video.cancelVideoFrameCallback(id);
            signal.removeEventListener("abort", done);
            resolve();
        };
        const id = video.requestVideoFrameCallback(done);
        signal.addEventListener("abort", done);
    });
}

export function Camera({ delegate, label }: { delegate: Delegate; label: string }) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const controllerRef = useRef<AbortController | null>(null);
    const [busy, setBusy] = useState(false);
    const [status, setStatus] = useState("Camera off.");

    // Stop if the page is closed while starting or recording.
    useEffect(() => () => controllerRef.current?.abort(), []);

    async function record() {
        const video = videoRef.current;
        if (!video) return;
        const controller = new AbortController();
        controllerRef.current = controller;
        const { signal } = controller;
        setBusy(true);
        setStatus("Waiting for the camera...");
        let stream: MediaStream | undefined;
        let landmarker: Awaited<ReturnType<typeof createLandmarker>> | undefined;
        const frames: FrameArrays[] = [];
        try {
            stream = await navigator.mediaDevices.getUserMedia({ video: true });
            if (!signal.aborted) {
                setStatus("Loading the model...");
                landmarker = await createLandmarker(delegate);
            }
            if (landmarker && !signal.aborted) {
                setStatus("Starting the video...");
                video.srcObject = stream;
                await video.play();

                const [track] = stream.getVideoTracks();
                track.addEventListener("ended", () => controller.abort(), { once: true });
                if (track.readyState === "ended") controller.abort();

                const start = performance.now();
                while (!signal.aborted) {
                    await nextFrame(video, signal);
                    if (signal.aborted) break;
                    const result = landmarker.detectForVideo(video, performance.now());
                    frames.push(frameArrays(result, video.videoWidth / video.videoHeight));
                    setStatus(`Recording: ${frames.length} frames`);
                }
                if (frames.length) {
                    const fps = (1000 * frames.length) / (performance.now() - start);
                    const hands = saveFrames(frames, label, "camera");
                    setStatus(
                        `${delegate}: ${frames.length} frames, ${fps.toFixed(1)} fps, ${hands}`,
                    );
                }
            }
            if (!frames.length) setStatus("Stopped before any frame was recorded.");
        } catch (error) {
            setStatus(error instanceof Error ? error.message : String(error));
        } finally {
            stream?.getTracks().forEach((track) => track.stop());
            landmarker?.close();
            setBusy(false);
        }
    }

    return (
        <section className="flex flex-col gap-2">
            <h2 className="text-xl font-semibold">Live camera</h2>
            <button
                className="rounded border p-2 font-medium disabled:opacity-50"
                disabled={busy}
                onClick={record}
            >
                Start recording
            </button>
            <button
                className="rounded border p-2 font-medium disabled:opacity-50"
                disabled={!busy}
                onClick={() => controllerRef.current?.abort()}
            >
                Stop and download
            </button>
            <p role="status">{status}</p>
            <video ref={videoRef} className="w-full" muted playsInline />
        </section>
    );
}
