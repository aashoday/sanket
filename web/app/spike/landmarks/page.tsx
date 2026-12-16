"use client";

import { useRef, useState } from "react";

import type { FrameArrays } from "@/lib/landmarks";

import { extractVideo, type Delegate } from "./extract-video";

export default function LandmarkSpikePage() {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [file, setFile] = useState<File | null>(null);
    const [label, setLabel] = useState("");
    const [fps, setFps] = useState(25);
    const [delegate, setDelegate] = useState<Delegate>("CPU");
    const [status, setStatus] = useState("Choose a video.");
    const [busy, setBusy] = useState(false);

    async function extract() {
        const video = videoRef.current;
        if (!video || !file) return;
        setBusy(true);
        setStatus("Loading the model...");
        try {
            const { frames, detectMs } = await extractVideo(video, file, fps, delegate, setStatus);
            const rate = (first: number) =>
                ((100 * frames.filter((f) => f.mask[first]).length) / frames.length).toFixed(1);
            setStatus(
                `${delegate}: ${frames.length} frames, ` +
                    `${((1000 * frames.length) / detectMs).toFixed(1)} fps, ` +
                    `left hand ${rate(33)}%, right hand ${rate(54)}%`,
            );
            download(frames);
        } catch (error) {
            setStatus(error instanceof Error ? error.message : String(error));
        } finally {
            setBusy(false);
        }
    }

    function download(frames: FrameArrays[]) {
        const sample = {
            landmarks: frames.map((f) => f.points),
            mask: frames.map((f) => f.mask),
            label,
        };
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob([JSON.stringify(sample)]));
        link.download = `${file?.name.replace(/\.[^.]+$/, "")}.json`;
        link.click();
        URL.revokeObjectURL(link.href);
    }

    return (
        <main className="mx-auto flex max-w-xl flex-col gap-4 p-4">
            <h1 className="text-2xl font-semibold">Landmark spike</h1>
            <label>
                Video file
                <input
                    type="file"
                    accept="video/*"
                    className="block w-full"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
            </label>
            <label>
                Label
                <input
                    value={label}
                    className="block w-full rounded border p-2"
                    onChange={(e) => setLabel(e.target.value)}
                />
            </label>
            <label>
                Video frame rate
                <input
                    type="number"
                    value={fps}
                    min={1}
                    className="block w-full rounded border p-2"
                    onChange={(e) => setFps(Number(e.target.value))}
                />
            </label>
            <label>
                Delegate
                <select
                    value={delegate}
                    className="block w-full rounded border p-2"
                    onChange={(e) => setDelegate(e.target.value as Delegate)}
                >
                    <option>CPU</option>
                    <option>GPU</option>
                </select>
            </label>
            <button
                className="rounded border p-2 font-medium disabled:opacity-50"
                disabled={!file || busy || fps <= 0}
                onClick={extract}
            >
                Extract
            </button>
            <p role="status">{status}</p>
            <video ref={videoRef} className="w-full" muted playsInline preload="auto" />
        </main>
    );
}
