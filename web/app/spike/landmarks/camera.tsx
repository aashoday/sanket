"use client";

import { useEffect, useRef, useState } from "react";

import { Landmarker } from "@/lib/landmarker-client";
import { frameArrays, type FrameArrays } from "@/lib/landmarks";

import { createLandmarker, type Delegate } from "./extract-video";
import { saveFrames } from "./report";

export type ExtractorName = "holistic" | "pose-lite" | "pose-full";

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

export function Camera({
    delegate,
    label,
    extractor,
}: {
    delegate: Delegate;
    label: string;
    extractor: ExtractorName;
}) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const controllerRef = useRef<AbortController | null>(null);
    const [busy, setBusy] = useState(false);
    const [mirror, setMirror] = useState(false);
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

    /** Same recording, with Pose + Hand Landmarker in a worker. Frames are read unmirrored. */
    async function recordFast() {
        const video = videoRef.current;
        if (!video) return;
        const controller = new AbortController();
        controllerRef.current = controller;
        const { signal } = controller;
        setBusy(true);
        setStatus("Waiting for the camera...");
        let stream: MediaStream | undefined;
        let fast: Landmarker | undefined;
        const frames: FrameArrays[] = [];
        try {
            stream = await navigator.mediaDevices.getUserMedia({ video: true });
            if (!signal.aborted) {
                setStatus("Loading the models...");
                const poseModel = extractor === "pose-lite" ? "lite" : "full";
                fast = (await Landmarker.load(delegate, poseModel)).landmarker;
            }
            if (fast && !signal.aborted) {
                setStatus("Starting the video...");
                video.srcObject = stream;
                await video.play();

                const [track] = stream.getVideoTracks();
                track.addEventListener("ended", () => controller.abort(), { once: true });
                if (track.readyState === "ended") controller.abort();

                let poseMs = 0;
                let handMs = 0;
                let lastTimestamp = -1;
                const start = performance.now();
                while (!signal.aborted) {
                    await nextFrame(video, signal);
                    if (signal.aborted) break;
                    // createImageBitmap reads the camera pixels; the CSS mirror does not change them.
                    const bitmap = await createImageBitmap(video);
                    const timestampMs = Math.max(
                        lastTimestamp + 1,
                        Math.floor(performance.now() - start),
                    );
                    lastTimestamp = timestampMs;
                    const result = await fast.frame(bitmap, timestampMs);
                    poseMs += result.poseMs;
                    handMs += result.handMs;
                    frames.push({ points: result.points, mask: result.mask });
                    setStatus(`Recording: ${frames.length} frames`);
                }
                if (frames.length) {
                    const fps = (1000 * frames.length) / (performance.now() - start);
                    const hands = saveFrames(frames, label, `camera.${extractor}`);
                    setStatus(
                        `${extractor} ${delegate}: ${frames.length} frames, ${fps.toFixed(1)} fps, ` +
                            `pose ${(poseMs / frames.length).toFixed(1)} ms + ` +
                            `hand ${(handMs / frames.length).toFixed(1)} ms, ${hands}`,
                    );
                }
            }
            if (!frames.length) setStatus("Stopped before any frame was recorded.");
        } catch (error) {
            setStatus(error instanceof Error ? error.message : String(error));
        } finally {
            stream?.getTracks().forEach((track) => track.stop());
            fast?.close();
            setBusy(false);
        }
    }

    return (
        <section className="flex flex-col gap-2">
            <h2 className="text-xl font-semibold">Live camera</h2>
            <button
                className="rounded border p-2 font-medium disabled:opacity-50"
                disabled={busy}
                onClick={extractor === "holistic" ? record : recordFast}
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
            <label className="flex items-center gap-2">
                <input
                    id="mirror-preview"
                    name="mirror-preview"
                    type="checkbox"
                    checked={mirror}
                    onChange={(e) => setMirror(e.target.checked)}
                />
                Mirror preview (landmarks must not change)
            </label>
            <p role="status">{status}</p>
            <video
                ref={videoRef}
                className="w-full"
                style={{ transform: mirror ? "scaleX(-1)" : undefined }}
                muted
                playsInline
            />
        </section>
    );
}
