import { describe, expect, it, vi } from "vitest";

import type { Checker } from "./checker";
import { shareChecker } from "./source";

const makeChecker = () =>
    ({
        countHands: async () => 2,
        check: async () => "looks_like" as const,
        close: vi.fn(),
    }) satisfies Checker<string>;

describe("shareChecker", () => {
    it("loads once, also for two calls at the same time", async () => {
        const load = vi.fn(async () => makeChecker());
        const source = shareChecker<string>(load);
        const [a, b] = await Promise.all([source.get(() => {}), source.get(() => {})]);
        expect(a).toBe(b);
        expect(await source.get(() => {})).toBe(a);
        expect(load).toHaveBeenCalledOnce();
    });

    it("tells a later call how far the download is", async () => {
        let report: (percent: number) => void = () => {};
        const source = shareChecker<string>((onProgress) => {
            report = onProgress;
            return new Promise(() => {});
        });
        void source.get(() => {});
        report(40);
        const seen: number[] = [];
        void source.get((percent) => seen.push(percent));
        report(50);
        expect(seen).toEqual([40, 50]);
    });

    it("loads again after a failure", async () => {
        const checker = makeChecker();
        const load = vi.fn(async () => checker).mockRejectedValueOnce(new Error("no connection"));
        const source = shareChecker<string>(load);
        await expect(source.get(() => {})).rejects.toThrow("no connection");
        expect(await source.get(() => {})).toBe(checker);
    });

    it("stops the download and the checker on reset", async () => {
        const checker = makeChecker();
        const signals: AbortSignal[] = [];
        const source = shareChecker<string>(async (_, signal) => {
            signals.push(signal);
            return checker;
        });
        await source.get(() => {});
        source.reset();
        await Promise.resolve();
        expect(signals[0].aborted).toBe(true);
        expect(checker.close).toHaveBeenCalledOnce();
        source.reset();
        expect(checker.close).toHaveBeenCalledOnce();
    });
});
