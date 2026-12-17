"use client";

import { useEffect, useRef, useState } from "react";

import { frameArrays, type FrameArrays } from "@/lib/landmarks";

import { createLandmarker, type Delegate } from "./extract-video";
import { saveFrames } from "./report";

export function Camera({ delegate, label }: { delegate: Delegate; label: string }) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const recording = useRef(false);
    const [busy, setBusy] = useState(false);
    const [status, setStatus] = useState("Camera off.");

    // Stop the loop if the page is closed while recording.
    useEffect(() => () => void (recording.current = false), []);

    async function record() {
        const video = videoRef.current;
        if (!video) return;
        setBusy(true);
        setStatus("Waiting for the camera...");
        let stream: MediaStream | undefined;
        let landmarker: Awaited<ReturnType<typeof createLandmarker>> | undefined;
        try {
            stream = await navigator.mediaDevices.getUserMedia({ video: true });
            setStatus("Loading the model...");
            landmarker = await createLandmarker(delegate);
            setStatus("Starting the video...");
            video.srcObject = stream;
            await video.play();

            const frames: FrameArrays[] = [];
            recording.current = true;
            const start = performance.now();
            while (recording.current) {
                await new Promise((resolve) => video.requestVideoFrameCallback(resolve));
                const result = landmarker.detectForVideo(video, performance.now());
                frames.push(frameArrays(result, video.videoWidth / video.videoHeight));
                setStatus(`Recording: ${frames.length} frames`);
            }
            const fps = (1000 * frames.length) / (performance.now() - start);
            const hands = saveFrames(frames, label, "camera");
            setStatus(`${delegate}: ${frames.length} frames, ${fps.toFixed(1)} fps, ${hands}`);
        } catch (error) {
            setStatus(error instanceof Error ? error.message : String(error));
        } finally {
            recording.current = false;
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
                onClick={() => (recording.current = false)}
            >
                Stop and download
            </button>
            <p role="status">{status}</p>
            <video ref={videoRef} className="w-full" muted playsInline />
        </section>
    );
}
