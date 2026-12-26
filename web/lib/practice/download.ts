import { MODEL_URL } from "@/lib/classifier-client";

/**
 * Every file that the checker needs, with its size in bytes after the browser unpacks it. The
 * sizes are only for the progress bar, so a small difference does no harm.
 */
export const CHECKER_FILES = [
    { url: "/models/pose_landmarker_lite.task", bytes: 5_777_746 },
    { url: "/models/hand_landmarker.task", bytes: 7_819_105 },
    { url: MODEL_URL, bytes: 2_094_951 },
    { url: "/wasm/vision_wasm_internal.wasm", bytes: 14_754_812 },
    { url: "/ort/ort-wasm-simd-threaded.wasm", bytes: 14_848_852 },
] as const;

/** What the learner downloads the first time. It is less than the sizes above, because the site packs the files. */
export const CHECKER_MB = 24;

type File = { url: string; bytes: number };

/**
 * Downloads the files into the browser cache, so that the workers start fast and the learner sees
 * how far it is. `onProgress` gets a whole number from 0 to 100, and it never goes down.
 */
export async function downloadFiles(
    onProgress: (percent: number) => void,
    signal?: AbortSignal,
    files: readonly File[] = CHECKER_FILES,
): Promise<void> {
    const total = files.reduce((sum, { bytes }) => sum + bytes, 0);
    const done = new Array<number>(files.length).fill(0);
    let shown = -1;
    const report = () => {
        const percent = Math.floor((100 * done.reduce((sum, bytes) => sum + bytes, 0)) / total);
        if (percent <= shown) return;
        shown = percent;
        onProgress(percent);
    };
    report();
    await Promise.all(
        files.map(async ({ url, bytes }, i) => {
            const response = await fetch(url, { signal });
            if (!response.ok) throw new Error(`cannot download ${url} (${response.status})`);
            const reader = response.body?.getReader();
            while (reader) {
                const { done: finished, value } = await reader.read();
                if (finished) break;
                done[i] = Math.min(bytes, done[i] + value.length);
                report();
            }
            done[i] = bytes;
            report();
        }),
    );
}
