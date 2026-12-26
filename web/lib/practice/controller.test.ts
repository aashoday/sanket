import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CaptureState } from "@/lib/capture/controller";
import type { PracticeOutcome } from "@/lib/progress/state";

import type { Checker } from "./checker";
import { LOOK_MS, LOOKS_BEFORE_HINT, PracticeController } from "./controller";
import { shareChecker } from "./source";

const TARGETS = Array.from({ length: 15 }, (_, i) => i * 200);

/** A camera that does what the test says. A frame is a string. */
function fakeCapture() {
    let state: CaptureState<string> = { status: "asking" };
    const listeners = new Set<() => void>();
    const set = (next: CaptureState<string>) => {
        state = next;
        listeners.forEach((listener) => listener());
    };
    return {
        getState: () => state,
        subscribe: (listener: () => void) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        start: vi.fn(async () => set({ status: "starting" })),
        record: vi.fn(() => {
            if (state.status === "ready" && !state.tooDark) {
                set({ status: "countdown", step: "Get ready" });
            }
        }),
        dispose: vi.fn(() => set({ status: "asking" })),
        peek: vi.fn(() => "preview"),
        set,
        /** The recording ends, with this many of the 15 frames. */
        finish(found = 15) {
            set({
                status: "done",
                frameTimes: [],
                picks: TARGETS.map((target, i) =>
                    i < found
                        ? { target, time: target, item: `frame ${i}` }
                        : { target, time: null, item: null },
                ),
            });
        },
    };
}

function setUp({ load }: { load?: () => Promise<Checker<string>> } = {}) {
    const capture = fakeCapture();
    const checker = {
        countHands: vi.fn(async () => 2),
        check: vi.fn(async (): Promise<PracticeOutcome> => "looks_like"),
        close: vi.fn(),
    } satisfies Checker<string>;
    const loader = vi.fn(load ?? (async () => checker));
    const release = vi.fn();
    const onResult = vi.fn(() => 5);
    const practice = new PracticeController<string>({
        capture,
        checker: shareChecker(loader),
        includeClass: "48. Hello",
        onResult,
        release,
    });
    const disconnect = practice.connect();
    /** Everything up to the "Record 3 seconds" button. */
    const ready = async () => {
        practice.turnOn();
        capture.set({ status: "ready", tooDark: false });
        await vi.advanceTimersByTimeAsync(0);
    };
    return { capture, checker, loader, release, onResult, practice, disconnect, ready };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("the way to a result", () => {
    it.each<PracticeOutcome>(["looks_like", "does_not_look_like", "not_sure"])(
        "goes from the camera to %s",
        async (outcome) => {
            const { capture, checker, practice, onResult, ready } = setUp();
            checker.check.mockResolvedValue(outcome);
            expect(practice.getState()).toEqual({ step: "camera", handsHidden: false });
            await ready();
            practice.record();
            expect(capture.record).toHaveBeenCalledOnce();

            capture.finish();
            expect(practice.getState()).toEqual({ step: "checking" });
            await vi.advanceTimersByTimeAsync(0);

            expect(practice.getState()).toEqual({ step: "result", result: { outcome, earned: 5 } });
            expect(onResult).toHaveBeenCalledExactlyOnceWith(outcome);
            const [frames, sign] = checker.check.mock.calls[0] as unknown as [unknown[], string];
            expect(frames).toHaveLength(15);
            expect(sign).toBe("48. Hello");
        },
    );

    it("tries again: the camera starts and records at once, with the same checker", async () => {
        const { capture, loader, practice, ready } = setUp();
        await ready();
        practice.record();
        capture.finish();
        await vi.advanceTimersByTimeAsync(0);

        practice.again();
        expect(practice.getState().step).toBe("camera");
        capture.set({ status: "ready", tooDark: false });
        await vi.advanceTimersByTimeAsync(0);
        expect(capture.getState().status).toBe("countdown");
        expect(loader).toHaveBeenCalledOnce();
    });

    it("waits for enough light after Try again, and then records without a new press", async () => {
        const { capture, practice, ready } = setUp();
        await ready();
        practice.record();
        capture.finish();
        await vi.advanceTimersByTimeAsync(0);

        practice.again();
        capture.set({ status: "ready", tooDark: true });
        await vi.advanceTimersByTimeAsync(0);
        expect(capture.getState().status).toBe("ready");
        capture.set({ status: "ready", tooDark: false });
        expect(capture.getState().status).toBe("countdown");
    });

    it("is not sure when the camera missed most of the sign, and frees the frames", async () => {
        const { capture, checker, practice, release, ready } = setUp();
        await ready();
        practice.record();
        capture.finish(7);
        await vi.advanceTimersByTimeAsync(0);
        expect(practice.getState()).toMatchObject({ result: { outcome: "not_sure" } });
        expect(checker.check).not.toHaveBeenCalled();
        expect(release).toHaveBeenCalledTimes(7);
    });
});

describe("the checker", () => {
    it("loads only when the camera is on, and shows how far it is", async () => {
        let progress: (percent: number) => void = () => {};
        let finish: (checker: Checker<string>) => void = () => {};
        const { capture, checker, loader, practice } = setUp({
            load: ((onProgress: typeof progress) => {
                progress = onProgress;
                return new Promise<Checker<string>>((resolve) => (finish = resolve));
            }) as () => Promise<Checker<string>>,
        });
        practice.turnOn();
        expect(loader).not.toHaveBeenCalled();
        capture.set({ status: "ready", tooDark: false });
        expect(practice.getState()).toEqual({ step: "loading", percent: 0 });
        progress(64);
        expect(practice.getState()).toEqual({ step: "loading", percent: 64 });
        practice.record();
        expect(capture.record).not.toHaveBeenCalled();

        finish(checker);
        await vi.advanceTimersByTimeAsync(0);
        expect(practice.getState()).toEqual({ step: "camera", handsHidden: false });
    });

    it("says that it did not start, turns the camera off, and can try again", async () => {
        const load = vi.fn<() => Promise<Checker<string>>>();
        load.mockRejectedValueOnce(new Error("no connection"));
        const { capture, checker, practice, ready } = setUp({ load });
        await ready();
        expect(practice.getState()).toEqual({ step: "checker-failed" });
        expect(capture.dispose).toHaveBeenCalled();

        load.mockResolvedValue(checker);
        practice.retryChecker();
        capture.set({ status: "ready", tooDark: false });
        await vi.advanceTimersByTimeAsync(0);
        expect(practice.getState()).toEqual({ step: "camera", handsHidden: false });
        expect(load).toHaveBeenCalledTimes(2);
    });

    it("stops the broken checker when a check fails, and gives no result", async () => {
        const { capture, checker, practice, onResult, ready } = setUp();
        checker.check.mockRejectedValue(new Error("worker error"));
        await ready();
        practice.record();
        capture.finish();
        await vi.advanceTimersByTimeAsync(0);
        expect(practice.getState()).toEqual({ step: "checker-failed" });
        expect(checker.close).toHaveBeenCalled();
        expect(onResult).not.toHaveBeenCalled();
    });

    it("lets the camera say what is wrong when it stops while the checker loads", async () => {
        const { capture, practice } = setUp({ load: () => new Promise(() => {}) });
        practice.turnOn();
        capture.set({ status: "ready", tooDark: false });
        capture.set({ status: "failed" });
        expect(practice.getState()).toEqual({ step: "camera", handsHidden: false });
    });
});

describe("a camera that starts again while the checker loads", () => {
    it("looks for hands once at a time, and stops when the learner leaves", async () => {
        let finish: (checker: Checker<string>) => void = () => {};
        const { capture, checker, practice, disconnect } = setUp({
            load: () => new Promise((resolve) => (finish = resolve)),
        });
        practice.turnOn();
        capture.set({ status: "ready", tooDark: false });
        capture.set({ status: "failed" });
        practice.turnOn();
        capture.set({ status: "ready", tooDark: false });
        finish(checker);
        await vi.advanceTimersByTimeAsync(0);
        expect(practice.getState()).toEqual({ step: "camera", handsHidden: false });

        await vi.advanceTimersByTimeAsync(LOOK_MS);
        expect(capture.peek).toHaveBeenCalledTimes(1);
        capture.peek.mockReturnValue(null as unknown as string);
        disconnect();
        await vi.advanceTimersByTimeAsync(10 * LOOK_MS);
        expect(capture.peek).toHaveBeenCalledTimes(1);
        expect(vi.getTimerCount()).toBe(0);
    });
});

describe('the "We can’t see both hands" hint', () => {
    const look = () => vi.advanceTimersByTimeAsync(LOOK_MS);

    it("shows after some looks without both hands, and does not stop the recording", async () => {
        const { capture, checker, practice, ready } = setUp();
        checker.countHands.mockResolvedValue(1);
        await ready();
        for (let i = 1; i < LOOKS_BEFORE_HINT; i += 1) await look();
        expect(practice.getState()).toEqual({ step: "camera", handsHidden: false });
        await look();
        expect(practice.getState()).toEqual({ step: "camera", handsHidden: true });
        practice.record();
        expect(capture.getState().status).toBe("countdown");
        expect(practice.getState()).toEqual({ step: "camera", handsHidden: false });
    });

    it("goes away when both hands are there", async () => {
        const { checker, practice, ready } = setUp();
        checker.countHands.mockResolvedValue(0);
        await ready();
        for (let i = 0; i < LOOKS_BEFORE_HINT; i += 1) await look();
        checker.countHands.mockResolvedValue(2);
        await look();
        expect(practice.getState()).toEqual({ step: "camera", handsHidden: false });
    });

    it("stops looking when the recording starts", async () => {
        const { capture, practice, ready } = setUp();
        await ready();
        practice.record();
        await vi.advanceTimersByTimeAsync(10 * LOOK_MS);
        expect(capture.peek).not.toHaveBeenCalled();
    });
});

describe("leaving the page", () => {
    it("turns the camera off and saves no late result", async () => {
        const { capture, checker, practice, onResult, disconnect, ready } = setUp();
        let answer: (outcome: PracticeOutcome) => void = () => {};
        checker.check.mockReturnValue(new Promise((resolve) => (answer = resolve)));
        await ready();
        practice.record();
        capture.finish();
        disconnect();
        answer("looks_like");
        await vi.advanceTimersByTimeAsync(0);
        expect(capture.dispose).toHaveBeenCalled();
        expect(onResult).not.toHaveBeenCalled();
        expect(practice.getState()).toEqual({ step: "camera", handsHidden: false });
    });
});
