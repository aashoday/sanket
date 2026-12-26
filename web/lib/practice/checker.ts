import { freeCanvas } from "@/lib/capture/free-canvas";
import classes from "@/lib/classes.json";
import { Classifier } from "@/lib/classifier-client";
import { Landmarker } from "@/lib/landmarker-client";
import { LEFT_SHOULDER, normalize, RIGHT_SHOULDER } from "@/lib/normalize";
import type { PracticeOutcome } from "@/lib/progress/state";

import { downloadFiles } from "./download";
import { decide } from "./rule";

/** One picked camera frame and its time in ms. */
export type Frame<T> = { item: T; time: number };

/** Checks signs. Every frame that it gets is freed, also when something fails. */
export interface Checker<T> {
    /** How many hands are in one frame of the preview: 0, 1 or 2. */
    countHands(item: T): Promise<number>;
    /** The result for one recording. `includeClass` is the chosen sign, like "48. Hello". */
    check(frames: Frame<T>[], includeClass: string): Promise<PracticeOutcome>;
    close(): void;
}

/** Points 33 to 53 are the left hand and 54 to 74 the right hand (lib/landmarks.ts). */
const WRISTS = [33, 54] as const;

/**
 * The real checker. It finds the hands and the body in each frame, and gives them to the sign
 * model. Both run in workers on this device, and no frame leaves the browser.
 */
export class SignChecker implements Checker<HTMLCanvasElement> {
    /** MediaPipe needs a time that goes up from frame to frame, also from one recording to the next. */
    private lastTime = 0;
    private closed = false;

    constructor(
        private readonly landmarker: Pick<Landmarker, "frame" | "close">,
        private readonly classifier: Pick<Classifier, "classify" | "close">,
        private readonly toBitmap: (canvas: HTMLCanvasElement) => Promise<ImageBitmap> = (canvas) =>
            createImageBitmap(canvas),
    ) {}

    async countHands(item: HTMLCanvasElement): Promise<number> {
        const { mask } = await this.landmarks(item, 1);
        return WRISTS.filter((point) => mask[point]).length;
    }

    async check(
        frames: Frame<HTMLCanvasElement>[],
        includeClass: string,
    ): Promise<PracticeOutcome> {
        return (await this.explain(frames, includeClass)).outcome;
    }

    /**
     * The result, and the sign that the model named (null if it was not asked). Practice never
     * shows that sign: it checks one sign, and does not turn signs into words.
     */
    async explain(
        frames: Frame<HTMLCanvasElement>[],
        includeClass: string,
    ): Promise<{ outcome: PracticeOutcome; top: string | null }> {
        try {
            const chosen = classes.indexOf(includeClass);
            if (chosen < 0) throw new Error(`the model does not know "${includeClass}"`);
            const points: number[][][] = [];
            const mask: boolean[][] = [];
            for (const [i, { item, time }] of frames.entries()) {
                const step = i === 0 ? 1 : time - frames[i - 1].time;
                const found = await this.landmarks(item, step);
                points.push(found.points);
                mask.push(found.mask);
            }
            // The model always names a sign, also for an empty room. So do not ask it when there
            // is no sign to see.
            const body = mask.some((frame) => frame[LEFT_SHOULDER] && frame[RIGHT_SHOULDER]);
            const hands = mask.some((frame) => WRISTS.some((point) => frame[point]));
            if (!body || !hands) {
                return { outcome: "not_sure", top: null };
            }
            const video = normalize({ points, mask });
            const { scores, top5 } = await this.classifier.classify(video.points, video.mask);
            return { outcome: decide(scores, chosen), top: top5[0].label };
        } finally {
            for (const { item } of frames) freeCanvas(item);
        }
    }

    close(): void {
        this.closed = true;
        this.landmarker.close();
        this.classifier.close();
    }

    private async landmarks(item: HTMLCanvasElement, step: number) {
        let bitmap: ImageBitmap;
        try {
            bitmap = await this.toBitmap(item);
        } finally {
            freeCanvas(item);
        }
        if (this.closed) {
            // The learner left while the bitmap was made. The worker is gone and cannot answer.
            bitmap.close();
            throw new Error("the checker was closed");
        }
        this.lastTime += Math.max(1, Math.round(step));
        // The bitmap goes to the worker, which closes it.
        return this.landmarker.frame(bitmap, this.lastTime);
    }
}

function emptyFrame(): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [640, 480];
    // Without a context there is no picture to read.
    canvas.getContext("2d");
    return canvas;
}

/** Downloads and starts the checker. `onProgress` gets the percent of the download. */
export async function loadChecker(
    onProgress: (percent: number) => void,
    signal?: AbortSignal,
): Promise<SignChecker> {
    await downloadFiles(onProgress, signal);
    const [landmarker, classifier] = await Promise.allSettled([
        // Not every browser can use the graphics card here. The processor is slower, but works.
        Landmarker.load("GPU", "lite").catch(() => Landmarker.load("CPU", "lite")),
        Classifier.load(),
    ]);
    if (landmarker.status === "fulfilled" && classifier.status === "fulfilled") {
        const checker = new SignChecker(landmarker.value.landmarker, classifier.value.classifier);
        try {
            // The first frame takes seconds, because the graphics card must get ready. So give it
            // an empty one now, and not the first frame of the learner.
            await checker.countHands(emptyFrame());
            signal?.throwIfAborted();
            return checker;
        } catch (error) {
            checker.close();
            throw error;
        }
    }
    if (landmarker.status === "fulfilled") landmarker.value.landmarker.close();
    if (classifier.status === "fulfilled") classifier.value.classifier.close();
    throw landmarker.status === "rejected"
        ? landmarker.reason
        : (classifier as PromiseRejectedResult).reason;
}
