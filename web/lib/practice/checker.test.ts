import { describe, expect, it, vi } from "vitest";

import classes from "@/lib/classes.json";
import { LEFT_SHOULDER, RIGHT_SHOULDER } from "@/lib/normalize";

import { SignChecker } from "./checker";

const HELLO = classes.indexOf("48. Hello");
const LEFT_WRIST = 33;

/** One frame with these points found, each at its own place. */
function found(...points: number[]) {
    return {
        points: Array.from({ length: 75 }, (_, i) =>
            points.includes(i) ? [i / 75, i / 150, 0] : [0, 0, 0],
        ),
        mask: Array.from({ length: 75 }, (_, i) => points.includes(i)),
        poseMs: 1,
        handMs: 1,
    };
}

const canvases = (count: number, start = 0) =>
    Array.from({ length: count }, (_, i) => ({
        item: { width: 640, height: 480 } as HTMLCanvasElement,
        time: start + i * 200,
    }));

function setUp(frame = found(LEFT_SHOULDER, RIGHT_SHOULDER, LEFT_WRIST)) {
    const scores = new Float32Array(classes.length);
    scores[HELLO] = 20;
    const landmarker = { frame: vi.fn(async () => frame), close: vi.fn() };
    const classifier = {
        classify: vi.fn(async () => ({
            scores,
            top5: [{ label: "48. Hello", name: "Hello", score: 20, probability: 1 }],
            ms: 1,
        })),
        close: vi.fn(),
    };
    const checker = new SignChecker(landmarker, classifier, async () => ({}) as ImageBitmap);
    return { checker, landmarker, classifier };
}

describe("SignChecker", () => {
    it("gives the result for the chosen sign", async () => {
        const { checker, classifier } = setUp();
        expect(await checker.check(canvases(15), "48. Hello")).toBe("looks_like");
        expect(await checker.check(canvases(15), "47. Red")).toBe("does_not_look_like");
        const [points, mask] = classifier.classify.mock.calls[0] as unknown as [
            unknown[],
            unknown[],
        ];
        expect(points).toHaveLength(15);
        expect(mask).toHaveLength(15);
    });

    it("empties every frame", async () => {
        const { checker } = setUp();
        const frames = canvases(15);
        await checker.check(frames, "48. Hello");
        for (const { item } of frames) expect([item.width, item.height]).toEqual([0, 0]);
    });

    it("empties every frame when the landmarker fails too", async () => {
        const { checker, landmarker } = setUp();
        landmarker.frame.mockRejectedValue(new Error("worker error"));
        const frames = canvases(15);
        await expect(checker.check(frames, "48. Hello")).rejects.toThrow("worker error");
        for (const { item } of frames) expect(item.width).toBe(0);
    });

    it("gives times that always go up, also from one recording to the next", async () => {
        const { checker, landmarker } = setUp();
        await checker.countHands(canvases(1)[0].item);
        await checker.check(canvases(3, 9000), "48. Hello");
        await checker.check(canvases(2, 100), "48. Hello");
        const times = landmarker.frame.mock.calls.map((call) => (call as unknown[])[1]);
        expect(times).toEqual([1, 2, 202, 402, 403, 603]);
    });

    it.each([
        ["nobody", found()],
        ["no hands", found(LEFT_SHOULDER, RIGHT_SHOULDER)],
        ["no shoulders", found(LEFT_WRIST)],
    ])("is not sure and does not ask the model when there is %s", async (_, frame) => {
        const { checker, classifier } = setUp(frame);
        expect(await checker.check(canvases(15), "48. Hello")).toBe("not_sure");
        expect(classifier.classify).not.toHaveBeenCalled();
    });

    it("counts the hands", async () => {
        for (const [frame, hands] of [
            [found(), 0],
            [found(33), 1],
            [found(33, 54), 2],
        ] as const) {
            const { checker } = setUp(frame);
            expect(await checker.countHands(canvases(1)[0].item)).toBe(hands);
        }
    });

    it("refuses a sign that the model does not know", async () => {
        const { checker } = setUp();
        await expect(checker.check(canvases(1), "1. Nothing")).rejects.toThrow("does not know");
    });

    it("frees everything when it closes while a bitmap is made", async () => {
        const { landmarker, classifier } = setUp();
        const bitmap = { close: vi.fn() };
        let made: (bitmap: ImageBitmap) => void = () => {};
        const checker = new SignChecker(
            landmarker,
            classifier,
            () => new Promise((resolve) => (made = resolve)),
        );
        const frames = canvases(15);
        const check = checker.check(frames, "48. Hello");
        checker.close();
        made(bitmap as unknown as ImageBitmap);
        await expect(check).rejects.toThrow("closed");
        expect(bitmap.close).toHaveBeenCalledOnce();
        expect(landmarker.frame).not.toHaveBeenCalled();
        for (const { item } of frames) expect(item.width).toBe(0);
    });

    it("stops both workers", () => {
        const { checker, landmarker, classifier } = setUp();
        checker.close();
        expect(landmarker.close).toHaveBeenCalled();
        expect(classifier.close).toHaveBeenCalled();
    });
});
