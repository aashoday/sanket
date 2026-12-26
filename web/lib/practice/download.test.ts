import { readFileSync } from "node:fs";

import { afterEach, describe, expect, it, vi } from "vitest";

import { CHECKER_FILES, downloadFiles } from "./download";

afterEach(() => vi.unstubAllGlobals());

const answer = (sizes: number[]) =>
    new Response(
        new ReadableStream({
            start(controller) {
                for (const size of sizes) controller.enqueue(new Uint8Array(size));
                controller.close();
            },
        }),
    );

describe("downloadFiles", () => {
    it("goes from 0 to 100 and never down, also when a file is not the size we expect", async () => {
        const files: Record<string, number[]> = { "/a": [10, 30], "/b": [100], "/c": [5] };
        vi.stubGlobal(
            "fetch",
            vi.fn(async (url: string) => answer(files[url])),
        );
        const seen: number[] = [];
        await downloadFiles((percent) => seen.push(percent), undefined, [
            { url: "/a", bytes: 40 },
            { url: "/b", bytes: 50 },
            { url: "/c", bytes: 10 },
        ]);
        expect(seen[0]).toBe(0);
        expect(seen.at(-1)).toBe(100);
        expect(seen).toEqual([...new Set(seen)].sort((a, b) => a - b));
    });

    it("fails when a file is missing", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn(async () => new Response(null, { status: 404 })),
        );
        await expect(downloadFiles(() => {})).rejects.toThrow("404");
    });

    it("downloads every file that next.config.ts looks for, except the small scripts", () => {
        const config = readFileSync(new URL("../../next.config.ts", import.meta.url), "utf8");
        const listed = [...config.matchAll(/"((?:models|wasm|ort)\/[^"]+)"/g)].map(
            ([, file]) => `/${file}`,
        );
        const big = listed.filter((file) => !/\.m?js$/.test(file));
        expect(big.sort()).toEqual(CHECKER_FILES.map(({ url }) => url).sort());
    });
});
