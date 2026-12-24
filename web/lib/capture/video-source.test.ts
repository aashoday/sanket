import { afterEach, describe, expect, it, vi } from "vitest";

import { watchFrames } from "@/lib/capture/video-source";

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("watchFrames with requestVideoFrameCallback", () => {
    it("gives the capture time when there is one, else the callback time", () => {
        const callbacks: Array<(now: number, metadata: VideoFrameCallbackMetadata) => void> = [];
        const video = {
            requestVideoFrameCallback: vi.fn((callback) => callbacks.push(callback)),
            cancelVideoFrameCallback: vi.fn(),
        };
        const times: number[] = [];
        const stop = watchFrames(video, (time) => times.push(time));

        callbacks[0](100, { captureTime: 90 } as VideoFrameCallbackMetadata);
        callbacks[1](140, {} as VideoFrameCallbackMetadata);
        stop();
        callbacks[2](180, { captureTime: 170 } as VideoFrameCallbackMetadata);

        expect(times).toEqual([90, 140]);
        expect(video.cancelVideoFrameCallback).toHaveBeenCalledWith(3);
    });
});

describe("watchFrames without requestVideoFrameCallback", () => {
    it("gives a frame only when a new frame was presented", () => {
        const frames: Array<(now: number) => void> = [];
        vi.stubGlobal("requestAnimationFrame", (callback: (now: number) => void) =>
            frames.push(callback),
        );
        const cancel = vi.fn();
        vi.stubGlobal("cancelAnimationFrame", cancel);
        let presented = 10;
        const video = {
            requestVideoFrameCallback: undefined,
            cancelVideoFrameCallback: () => {},
            getVideoPlaybackQuality: () =>
                ({ totalVideoFrames: presented }) as VideoPlaybackQuality,
        } as unknown as Parameters<typeof watchFrames>[0];
        const times: number[] = [];
        const stop = watchFrames(video, (time) => times.push(time));

        frames[0](16); // the camera has not given a new frame
        presented = 11;
        frames[1](33);
        frames[2](50); // still 11: the clock runs, the picture does not
        presented = 13;
        frames[3](66);
        stop();
        presented = 14;
        frames[4](83);

        expect(times).toEqual([33, 66]);
        expect(cancel).toHaveBeenCalledWith(5);
    });
});
