"use client";

import { useState } from "react";

import { Classifier, MODEL_URL } from "@/lib/classifier-client";
import golden from "@/lib/fixtures/onnx-golden.json";
import { median } from "@/lib/normalize";

import { ms, repeatFrames } from "./measure";

// Issue #162: a 75-frame input, the longest the issue asks to time.
const FRAMES = 75;
const RUNS = 20;
const TOLERANCE = 1e-4;

type Row = [string, string];

export default function OnnxSpikePage() {
    const [rows, setRows] = useState<Row[]>([]);
    const [status, setStatus] = useState("Press Run. Keep this tab in front while it runs.");
    const [busy, setBusy] = useState(false);

    async function run() {
        setBusy(true);
        setRows([]);
        const found: Row[] = [];
        const add = (name: string, value: string) => {
            found.push([name, value]);
            setRows([...found]);
        };
        let classifier: Classifier | null = null;
        try {
            add("Device", navigator.userAgent);
            add("CPU threads (navigator)", String(navigator.hardwareConcurrency));

            setStatus("Downloading and loading the model...");
            // A new address, to measure a real download and not the browser cache.
            const loaded = await Classifier.load(`${MODEL_URL}?t=${Date.now()}`);
            classifier = loaded.classifier;
            const { bytes, downloadMs, loadMs } = loaded.timing;
            add("Model file", `${(bytes / 1e6).toFixed(2)} MB`);
            add("Download", `${ms(downloadMs)} ms`);
            add("Load (create session)", `${ms(loadMs)} ms`);

            setStatus("Checking the golden vectors...");
            let largest = 0;
            let same = 0;
            for (const vector of golden.vectors) {
                const mask = vector.mask.map((frame) => frame.map(Boolean));
                const { scores, top5 } = await classifier.classify(vector.landmarks, mask);
                vector.scores.forEach(
                    (s, i) => (largest = Math.max(largest, Math.abs(scores[i] - s))),
                );
                if (top5[0].label === vector.top1) same++;
            }
            const passed = largest <= TOLERANCE && same === golden.vectors.length;
            add("Golden: largest score difference", largest.toExponential(2));
            add("Golden: same top-1", `${same} of ${golden.vectors.length}`);
            add("Golden check", passed ? "passed" : "FAILED");

            setStatus(`Timing a ${FRAMES}-frame input...`);
            const video = golden.vectors[0];
            const landmarks = repeatFrames(video.landmarks, FRAMES);
            const mask = repeatFrames(
                video.mask.map((frame) => frame.map(Boolean)),
                FRAMES,
            );
            const first = await classifier.classify(landmarks, mask);
            const times: number[] = [];
            for (let i = 0; i < RUNS; i++) {
                times.push((await classifier.classify(landmarks, mask)).ms);
            }
            add(`Inference, ${FRAMES} frames, first run`, `${ms(first.ms)} ms`);
            add(
                `Inference, ${FRAMES} frames, median of ${RUNS}`,
                `${ms(median(times))} ms (min ${ms(Math.min(...times))}, max ${ms(Math.max(...times))})`,
            );
            setStatus("Done. Copy the table into the report.");
        } catch (error) {
            setStatus(error instanceof Error ? error.message : String(error));
        } finally {
            classifier?.close();
            setBusy(false);
        }
    }

    return (
        <main className="mx-auto flex max-w-xl flex-col gap-4 p-4">
            <h1 className="text-2xl font-semibold">ONNX model spike</h1>
            <p>
                Loads the sign model in a Web Worker, checks it on the golden vectors and times one
                {` ${FRAMES}`}-frame input. See <code>docs/web/onnx-browser.md</code>.
            </p>
            <button
                className="rounded border p-2 font-medium disabled:opacity-50"
                disabled={busy}
                onClick={run}
            >
                Run
            </button>
            <p role="status">{status}</p>
            {rows.length > 0 && (
                <table className="w-full text-left text-sm">
                    <tbody>
                        {rows.map(([name, value]) => (
                            <tr key={name} className="border-t align-top">
                                <th className="py-1 pr-2 font-medium">{name}</th>
                                <td className="py-1 break-all">{value}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </main>
    );
}
