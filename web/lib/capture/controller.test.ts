import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    CaptureController,
    COUNTDOWN,
    errorState,
    type FrameSource,
} from "@/lib/capture/controller";

/** A fake camera stream with one video track. */
function fakeStream() {
    const listeners: Array<() => void> = [];
    const track = {
        stop: vi.fn(),
        addEventListener: (_: string, listener: () => void) => listeners.push(listener),
        end: () => listeners.forEach((listener) => listener()),
    };
    const stream = {
        getTracks: () => [track],
        getVideoTracks: () => [track],
    } as unknown as MediaStream;
    return { stream, track };
}

/** A fake video: frames are sent by the test with `emit`. */
function fakeSource(luma: { value: number | null }) {
    let onFrame: ((time: number) => void) | null = null;
    let copies = 0;
    const source = {
        watch: vi.fn((listener: (time: number) => void) => {
            onFrame = listener;
            return () => {
                onFrame = null;
            };
        }),
        copy: () => `frame ${(copies += 1)}`,
        luma: () => luma.value,
        detach: vi.fn(),
        emit: (time: number) => onFrame?.(time),
        get watching() {
            return onFrame !== null;
        },
    };
    return source satisfies FrameSource<string>;
}

/** `navigator.mediaDevices` with a getUserMedia that gives the stream or fails. */
const devices = (result: MediaStream | Error) => ({
    getUserMedia: vi.fn(() =>
        result instanceof Error ? Promise.reject(result) : Promise.resolve(result),
    ),
});

function setUp(result?: MediaStream | Error, lumaValue: number | null = 120) {
    const camera = fakeStream();
    const luma = { value: lumaValue };
    const source = fakeSource(luma);
    const release = vi.fn();
    const mediaDevices = devices(result ?? camera.stream);
    const controller = new CaptureController<string>({
        mediaDevices: () => mediaDevices,
        attach: async () => source,
        now: () => Date.now(),
        release,
    });
    return { controller, camera, source, luma, release, mediaDevices };
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
});
afterEach(() => {
    vi.useRealTimers();
});

describe("starting the camera", () => {
    it("starts on the asking screen and shows the preview once allowed", async () => {
        const { controller, mediaDevices } = setUp();
        expect(controller.getState()).toEqual({ status: "asking" });

        const started = controller.start();
        expect(controller.getState()).toEqual({ status: "starting" });
        await started;

        expect(controller.getState()).toEqual({ status: "ready", tooDark: false });
        expect(mediaDevices.getUserMedia).toHaveBeenCalledWith({
            video: { facingMode: "user" },
            audio: false,
        });
    });

    it.each<[string, Error, string]>([
        ["permission refused", new DOMException("denied", "NotAllowedError"), "blocked"],
        ["blocked by the page settings", new DOMException("no", "SecurityError"), "blocked"],
        ["no device", new DOMException("none", "NotFoundError"), "no-camera"],
        ["no device that fits", new DOMException("none", "OverconstrainedError"), "no-camera"],
        ["the camera is busy", new DOMException("busy", "NotReadableError"), "failed"],
        ["any other error", new Error("strange"), "failed"],
    ])("%s gives %s", async (_, error, status) => {
        const { controller } = setUp(error);
        await controller.start();
        expect(controller.getState()).toEqual({ status });
    });

    it("gives no camera when the browser has no navigator.mediaDevices", async () => {
        const controller = new CaptureController<string>({
            mediaDevices: () => undefined,
            attach: () => Promise.reject(new Error("not called")),
            now: () => 0,
        });
        await controller.start();
        expect(controller.getState()).toEqual({ status: "no-camera" });
    });

    it("can try again after an error", async () => {
        const { controller, mediaDevices, camera } = setUp(new DOMException("", "NotAllowedError"));
        await controller.start();
        mediaDevices.getUserMedia.mockResolvedValueOnce(camera.stream);
        await controller.start();
        expect(controller.getState().status).toBe("ready");
    });

    it("stops a stream that arrives after the component went away", async () => {
        const { controller, camera } = setUp();
        const started = controller.start();
        controller.dispose();
        await started;
        expect(camera.track.stop).toHaveBeenCalled();
        expect(controller.getState()).toEqual({ status: "asking" });
    });

    it("detaches a video that finishes starting after the component went away", async () => {
        const camera = fakeStream();
        const source = fakeSource({ value: 120 });
        let finishAttach: (value: typeof source) => void = () => {};
        let attaching = false;
        const controller = new CaptureController<string>({
            mediaDevices: () => devices(camera.stream),
            attach: () =>
                new Promise((resolve) => {
                    attaching = true;
                    finishAttach = resolve;
                }),
            now: () => 0,
        });
        const started = controller.start();
        await vi.waitFor(() => expect(attaching).toBe(true));
        controller.dispose();
        finishAttach(source);
        await started;
        expect(source.detach).toHaveBeenCalled();
        expect(camera.track.stop).toHaveBeenCalled();
        expect(controller.getState()).toEqual({ status: "asking" });
    });

    it("fails and stops the camera when the video cannot be shown", async () => {
        const camera = fakeStream();
        const controller = new CaptureController<string>({
            mediaDevices: () => devices(camera.stream),
            attach: () => Promise.reject(new Error("play() failed")),
            now: () => 0,
        });
        await controller.start();
        expect(controller.getState()).toEqual({ status: "failed" });
        expect(camera.track.stop).toHaveBeenCalled();
    });

    it("tells its listeners about each new state", async () => {
        const { controller } = setUp();
        const seen: string[] = [];
        const unsubscribe = controller.subscribe(() => seen.push(controller.getState().status));
        await controller.start();
        unsubscribe();
        controller.dispose();
        expect(seen).toEqual(["starting", "ready"]);
    });
});

describe("recording", () => {
    it("counts down, records 3 seconds at about 5 fps, then stops the camera", async () => {
        const { controller, camera, source } = setUp();
        await controller.start();
        controller.record();

        for (const step of COUNTDOWN) {
            expect(controller.getState()).toEqual({ status: "countdown", step });
            vi.advanceTimersByTime(1000);
        }
        expect(controller.getState()).toEqual({ status: "recording", secondsLeft: 3 });

        // The camera runs at 25 fps from 4000 ms (when recording starts) on.
        const badges: number[] = [];
        for (let time = 4000; time <= 7100; time += 40) {
            source.emit(time);
            const state = controller.getState();
            if (state.status === "recording" && badges.at(-1) !== state.secondsLeft) {
                badges.push(state.secondsLeft);
            }
            vi.advanceTimersByTime(40);
        }

        expect(badges).toEqual([3, 2, 1, 0]);
        const state = controller.getState();
        expect(state.status).toBe("done");
        if (state.status !== "done") return;
        expect(state.picks.map((pick) => pick.time)).toEqual(
            Array.from({ length: 15 }, (_, k) => 4000 + k * 200),
        );
        expect(state.picks.every((pick) => pick.item !== null)).toBe(true);
        expect(state.frameTimes.length).toBeGreaterThan(70);
        expect(camera.track.stop).toHaveBeenCalled();
        expect(source.detach).toHaveBeenCalled();
        expect(source.watching).toBe(false);
    });

    it("does not record while it is too dark, and goes on when the light is back", async () => {
        const { controller, luma } = setUp(undefined, 12);
        await controller.start();
        expect(controller.getState()).toEqual({ status: "ready", tooDark: true });

        controller.record();
        vi.advanceTimersByTime(100);
        expect(controller.getState()).toEqual({ status: "ready", tooDark: true });

        luma.value = 130;
        vi.advanceTimersByTime(500);
        expect(controller.getState()).toEqual({ status: "ready", tooDark: false });
    });

    it("knows that it is dark before it tells anyone that it is ready", async () => {
        const { controller } = setUp(undefined, 12);
        controller.subscribe(() => controller.record());
        await controller.start();
        expect(controller.getState()).toEqual({ status: "ready", tooDark: true });
    });

    it("forgets the light checks that already ran", async () => {
        const { controller } = setUp();
        await controller.start();
        vi.advanceTimersByTime(60_000);
        const timers = (controller as unknown as { timers: Set<unknown> }).timers;
        expect(timers.size).toBe(1);
        expect(vi.getTimerCount()).toBe(1);
    });

    it("handles a timer that runs at once", async () => {
        const ran: string[] = [];
        const controller = new CaptureController<string>({
            mediaDevices: () => devices(fakeStream().stream),
            attach: async () => fakeSource({ value: 120 }),
            now: () => 0,
            setTimer: (run, ms) => {
                if (ms === 0) run();
                ran.push(String(ms));
                return () => {};
            },
        });
        await controller.start();
        expect(ran).toContain("500");
        expect((controller as unknown as { timers: Set<unknown> }).timers.size).toBe(1);
    });

    it("is not too dark before the preview has a picture", async () => {
        const { controller } = setUp(undefined, null);
        await controller.start();
        expect(controller.getState()).toEqual({ status: "ready", tooDark: false });
    });

    it("stops the camera and frees the copies when the component goes away while recording", async () => {
        const { controller, camera, source, release } = setUp();
        await controller.start();
        controller.record();
        vi.advanceTimersByTime(4000);
        source.emit(4000);
        source.emit(4200);

        controller.dispose();

        expect(camera.track.stop).toHaveBeenCalled();
        expect(source.watching).toBe(false);
        expect(release.mock.calls).toEqual([["frame 1"], ["frame 2"]]);
        expect(controller.getState()).toEqual({ status: "asking" });
        vi.runAllTimers();
        expect(controller.getState()).toEqual({ status: "asking" });
    });

    it("fails when the camera stops by itself", async () => {
        const { controller, camera } = setUp();
        await controller.start();
        controller.record();
        camera.track.end();
        expect(controller.getState()).toEqual({ status: "failed" });
        vi.runAllTimers();
        expect(controller.getState()).toEqual({ status: "failed" });
    });

    it("can record again after a recording, with a new camera stream", async () => {
        const { controller, mediaDevices } = setUp();
        await controller.start();
        controller.record();
        vi.advanceTimersByTime(7200);
        expect(controller.getState().status).toBe("done");

        await controller.start();
        expect(controller.getState().status).toBe("ready");
        expect(mediaDevices.getUserMedia).toHaveBeenCalledTimes(2);
    });
});

describe("peek", () => {
    it("gives a copy only while the preview is ready and has a picture", async () => {
        const { controller, luma } = setUp();
        expect(controller.peek()).toBeNull();
        await controller.start();
        expect(controller.peek()).toBe("frame 1");
        luma.value = null;
        expect(controller.peek()).toBeNull();
        luma.value = 120;
        controller.record();
        expect(controller.peek()).toBeNull();
    });
});

describe("errorState", () => {
    it("treats anything that is not an error as failed", () => {
        expect(errorState("NotAllowedError")).toBe("failed");
    });
});
