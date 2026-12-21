"use client";

import { useRef, useState } from "react";

import { Camera } from "./camera";
import { extractVideo, type Delegate } from "./extract-video";
import { extractVideoFast } from "./extract-fast";
import { saveFrames } from "./report";

export default function LandmarkSpikePage() {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [files, setFiles] = useState<File[]>([]);
    const [label, setLabel] = useState("");
    const [fps, setFps] = useState(25);
    const [delegate, setDelegate] = useState<Delegate>("CPU");
    const [extractor, setExtractor] = useState<"holistic" | "pose-lite" | "pose-full">("holistic");
    const [status, setStatus] = useState("Choose a video.");
    const [busy, setBusy] = useState(false);
    const [log, setLog] = useState<string[]>([]);

    /** One JSON per video, named after the video file. Several files: batch mode (#160). */
    async function extract() {
        const video = videoRef.current;
        if (!video || !files.length) return;
        setBusy(true);
        setLog([]);
        const failed: string[] = [];
        let last = "";
        for (const [index, file] of files.entries()) {
            const prefix = files.length > 1 ? `Video ${index + 1}/${files.length}: ` : "";
            const name = file.name.replace(/\.[^.]+$/, "");
            last = "";
            setStatus(`${prefix}loading the model...`);
            try {
                if (extractor === "holistic") {
                    const { frames, detectMs } = await extractVideo(
                        video,
                        file,
                        fps,
                        delegate,
                        (message) => setStatus(prefix + message),
                    );
                    const hands = saveFrames(frames, label, name);
                    const speed = ((1000 * frames.length) / detectMs).toFixed(1);
                    last = `${delegate}: ${frames.length} frames, ${speed} fps, ${hands}`;
                } else {
                    const r = await extractVideoFast(
                        video,
                        file,
                        fps,
                        delegate,
                        extractor === "pose-lite" ? "lite" : "full",
                        (message) => setStatus(prefix + message),
                    );
                    // The suffix keeps these files apart from the Holistic JSONs.
                    const hands = saveFrames(r.frames, label, `${name}.${extractor}`);
                    const n = r.frames.length;
                    const detectFps = ((1000 * n) / (r.poseMs + r.handMs)).toFixed(1);
                    const wholeFps = ((1000 * n) / r.roundTripMs).toFixed(1);
                    last =
                        `${extractor} ${delegate}: ${n} frames, ${detectFps} fps detect ` +
                        `(pose ${(r.poseMs / n).toFixed(1)} ms + hand ${(r.handMs / n).toFixed(1)} ms), ` +
                        `${wholeFps} fps with transfer, load ${r.loadMs.toFixed(0)} ms, ${hands}`;
                }
            } catch (error) {
                const reason = error instanceof Error ? error.message : String(error);
                failed.push(`${file.name} (${reason})`);
                last = `failed: ${reason}`;
            }
            setLog((lines) => [...lines, `${name}: ${last}`]);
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
                Extractor
                <select
                    value={extractor}
                    className="block w-full rounded border p-2"
                    onChange={(e) => setExtractor(e.target.value as typeof extractor)}
                >
                    <option value="holistic">Holistic</option>
                    <option value="pose-lite">Pose lite + Hand</option>
                    <option value="pose-full">Pose full + Hand</option>
                </select>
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
            <pre className="overflow-x-auto text-xs">{log.join("\n")}</pre>
            <video ref={videoRef} className="w-full" muted playsInline preload="auto" />
            <Camera delegate={delegate} label={label} extractor={extractor} />
        </main>
    );
}
