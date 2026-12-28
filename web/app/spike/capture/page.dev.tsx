"use client";

import { useCallback, useState } from "react";

import { CameraCapture } from "@/components/capture/camera-capture";
import { gapStats, type GapStats } from "@/lib/capture/schedule";

/** Spike of #191: record with the camera and see how even the picked frames are. */

type Row = GapStats & { cameraFps: number | null };

function cameraFps(times: number[]): number | null {
    if (times.length < 2) return null;
    return Math.round(((times.length - 1) / (times[times.length - 1] - times[0])) * 10000) / 10;
}

const show = (value: number | null) => (value === null ? "-" : String(value));

export default function CaptureSpike() {
    const [rows, setRows] = useState<Row[]>([]);
    const onDone = useCallback(
        (state: { picks: Parameters<typeof gapStats>[0]; frameTimes: number[] }) =>
            setRows((old) => [
                ...old,
                { ...gapStats(state.picks), cameraFps: cameraFps(state.frameTimes) },
            ]),
        [],
    );
    const summary = rows
        .map(
            (row, i) =>
                `${i + 1}: picked ${row.picked}/${row.picked + row.missing}, gaps ${show(row.meanGap)} ` +
                `(${show(row.minGap)}-${show(row.maxGap)}) ms, off schedule up to ${show(row.maxOffset)} ms, camera ${show(row.cameraFps)} fps`,
        )
        .join("\n");
    return (
        <main className="mx-auto flex w-full max-w-md flex-col gap-4 p-4">
            <h1 className="text-2xl font-bold">Spike: camera capture</h1>
            <p className="text-muted-foreground">
                Issue #191. Each recording keeps the frame nearest to every 200 ms. A gap of 200 ms
                is perfect. Nothing is saved or sent.
            </p>
            <CameraCapture onDone={onDone} />
            {rows.length > 0 && (
                <>
                    <h2 className="text-lg font-bold">Results</h2>
                    <pre className="overflow-x-auto rounded-lg bg-muted p-3 text-[13px]">
                        {`${navigator.userAgent}\n${summary}`}
                    </pre>
                </>
            )}
        </main>
    );
}
