"use client";

import { useRef, useState } from "react";

import { Camera } from "./camera";
import { extractVideo, type Delegate } from "./extract-video";
import { saveFrames } from "./report";

export default function LandmarkSpikePage() {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [files, setFiles] = useState<File[]>([]);
    const [label, setLabel] = useState("");
    const [fps, setFps] = useState(25);
    const [delegate, setDelegate] = useState<Delegate>("CPU");
    const [status, setStatus] = useState("Choose a video.");
    const [busy, setBusy] = useState(false);

    /** One JSON per video, named after the video file. Several files: batch mode (#160). */
    async function extract() {
        const video = videoRef.current;
        if (!video || !files.length) return;
        setBusy(true);
        const failed: string[] = [];
        let last = "";
        for (const [index, file] of files.entries()) {
            const prefix = files.length > 1 ? `Video ${index + 1}/${files.length}: ` : "";
            setStatus(`${prefix}loading the model...`);
            try {
                const { frames, detectMs } = await extractVideo(
                    video,
                    file,
                    fps,
                    delegate,
                    (message) => setStatus(prefix + message),
                );
                const name = file.name.replace(/\.[^.]+$/, "");
                const hands = saveFrames(frames, label, name);
                const speed = ((1000 * frames.length) / detectMs).toFixed(1);
                last = `${delegate}: ${frames.length} frames, ${speed} fps, ${hands}`;
            } catch (error) {
                const reason = error instanceof Error ? error.message : String(error);
                failed.push(`${file.name} (${reason})`);
            }
        }
        if (files.length === 1) setStatus(failed.length ? failed[0] : last);
        else {
            // The browser may still block a download, so count the files in Downloads.
            const requested = files.length - failed.length;
            const errors = failed.length ? ` Failed: ${failed.join(", ")}` : "";
            setStatus(
                `Requested ${requested} of ${files.length} JSON downloads. ` +
                    `Check that all ${requested} files are in Downloads.${errors}`,
            );
        }
        setBusy(false);
    }

    return (
        <main className="mx-auto flex max-w-xl flex-col gap-4 p-4">
            <h1 className="text-2xl font-semibold">Landmark spike</h1>
            <label>
                Video files (choose several for batch mode)
                <input
                    type="file"
                    accept="video/*"
                    multiple
                    className="block w-full"
                    onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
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
                disabled={!files.length || busy || fps <= 0}
                onClick={extract}
            >
                {files.length > 1 ? `Extract ${files.length} videos` : "Extract"}
            </button>
            <p role="status">{status}</p>
            <video ref={videoRef} className="w-full" muted playsInline preload="auto" />
            <Camera delegate={delegate} label={label} />
        </main>
    );
}
