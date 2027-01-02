import FILES from "./checker-files.json";
import { versioned } from "./address.mjs";

/**
 * Every large file that the checker needs, with its size in bytes after the browser unpacks it. The
 * small scripts load by themselves.
 */
export const CHECKER_FILES = FILES.filter(({ file }) => !/\.m?js$/.test(file)).map(
    ({ file, bytes }) => ({ url: `/${versioned(file)}`, bytes }),
);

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
