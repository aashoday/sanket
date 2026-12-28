"use client";

import { useState } from "react";

import { loadChecker, type Frame } from "@/lib/practice/checker";
import { FRAME_INTERVAL_MS } from "@/lib/capture/schedule";

import { waitFor } from "../landmarks/extract-video";
import { measure, type Attempt } from "./measure";

/** Spike of #212: give videos of known signs to the real checker of Practice, and count the results. */

/** The frames that Practice would pick from a video: one every 200 ms. */
async function framesOf(video: HTMLVideoElement, file: File) {
    const url = URL.createObjectURL(file);
    try {
        const loaded = waitFor(video, "loadeddata");
        video.src = url;
        await loaded;
        const total = Math.round((video.duration * 1000) / FRAME_INTERVAL_MS);
        const frames: Frame<HTMLCanvasElement>[] = [];
        for (let i = 0; i < total; i += 1) {
            const seeked = waitFor(video, "seeked");
            video.currentTime = ((i + 0.5) * FRAME_INTERVAL_MS) / 1000;
            await seeked;
            const item = document.createElement("canvas");
            [item.width, item.height] = [video.videoWidth, video.videoHeight];
            item.getContext("2d")?.drawImage(video, 0, 0);
            frames.push({ item, time: i * FRAME_INTERVAL_MS });
        }
        return frames;
    } finally {
        URL.revokeObjectURL(url);
    }
}

export default function PracticeSpike() {
    const [status, setStatus] = useState("Choose videos. Name each one like: 48. Hello__MVI_1.MOV");
    const [output, setOutput] = useState("");
    const [busy, setBusy] = useState(false);

    async function run(files: File[]) {
        if (files.length === 0) return;
        setBusy(true);
        setOutput("");
        const attempts: Attempt[] = [];
        const checker = await loadChecker((percent) => setStatus(`Loading ${percent}%`));
        const video = document.createElement("video");
        video.muted = true;
        try {
            for (const [i, file] of files.entries()) {
                setStatus(`Video ${i + 1} of ${files.length}`);
                const [sign] = file.name.split("__");
                const frames = await framesOf(video, file);
                const start = performance.now();
                const { outcome, top } = await checker.explain(frames, sign);
                attempts.push({
                    sign,
                    outcome,
                    top,
                    frames: frames.length,
                    ms: performance.now() - start,
                });
            }
        } finally {
            checker.close();
        }
        setStatus("Done");
        setOutput(JSON.stringify({ summary: measure(attempts), attempts }, null, 1));
    }

    return (
        <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4">
            <h1 className="text-2xl font-bold">Spike: the checker of Practice</h1>
            <input
                type="file"
                accept="video/*"
                multiple
                aria-label="Videos"
                disabled={busy}
                onChange={(event) =>
                    run(Array.from(event.target.files ?? []))
                        .catch((error: unknown) => setStatus(`Failed: ${String(error)}`))
                        .finally(() => setBusy(false))
                }
            />
            <p role="status">{status}</p>
            <pre className="overflow-x-auto text-xs">{output}</pre>
        </main>
    );
}
