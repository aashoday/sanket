/**
 * The camera capture of Practice, without React (issue #191).
 *
 * States: asking (before the learner turns the camera on), starting (the browser asks for
 * permission), blocked, no camera, failed, ready, countdown ("Get ready", 3, 2, 1),
 * recording (3 s, 2 s, 1 s, then 0 s for the last 100 ms) and done. The camera stops when
 * the capture is done and when `dispose` is called. Nothing is saved or sent: the picked
 * frames are only kept in memory and given to the caller.
 */

import { isTooDark } from "./brightness";
import { FRAME_INTERVAL_MS, FramePicker, RECORD_MS, type FramePick } from "./schedule";

export const COUNTDOWN = ["Get ready", "3", "2", "1"] as const;
export const STEP_MS = 1000;
/** How often the preview is checked for darkness while ready. */
export const LIGHT_CHECK_MS = 500;

export type Countdown = (typeof COUNTDOWN)[number];

export type CaptureState<T> =
    | { status: "asking" }
    | { status: "starting" }
    | { status: "blocked" }
    | { status: "no-camera" }
    | { status: "failed" }
    | { status: "ready"; tooDark: boolean }
    | { status: "countdown"; step: Countdown }
    | { status: "recording"; secondsLeft: number }
    | { status: "done"; picks: FramePick<T>[]; frameTimes: number[] };

/** The live video, as the controller sees it. */
export interface FrameSource<T> {
    /** Call `onFrame` with the time of each new frame, until the returned function is called. */
    watch(onFrame: (time: number) => void): () => void;
    /** A copy of the frame shown now. */
    copy(): T;
    /** The mean luma of the preview now, or null if there is no picture yet. */
    luma(): number | null;
    /** Stop showing the stream. */
    detach(): void;
}

export type CaptureDeps<T> = {
    /** Gives `navigator.mediaDevices`, or undefined where the browser has no camera access. */
    mediaDevices: () => Pick<MediaDevices, "getUserMedia"> | undefined;
    /** Show the stream and give its frames. */
    attach: (stream: MediaStream) => Promise<FrameSource<T>>;
    /** The clock of the frame times (performance.now in the browser). */
    now: () => number;
    setTimer?: (run: () => void, ms: number) => () => void;
    /** Called with a copy that is no longer needed. */
    release?: (item: T) => void;
};

/** The state for an error of getUserMedia. */
export function errorState(error: unknown): "blocked" | "no-camera" | "failed" {
    const name = error instanceof Error || error instanceof DOMException ? error.name : "";
    if (name === "NotAllowedError" || name === "SecurityError") return "blocked";
    if (name === "NotFoundError" || name === "OverconstrainedError") return "no-camera";
    return "failed";
}

const defaultTimer = (run: () => void, ms: number) => {
    const id = setTimeout(run, ms);
    return () => clearTimeout(id);
};

export class CaptureController<T> {
    private state: CaptureState<T> = { status: "asking" };
    private readonly listeners = new Set<() => void>();
    private stream: MediaStream | null = null;
    private source: FrameSource<T> | null = null;
    /** Cancels of the timers that have not fired yet. */
    private readonly timers = new Set<() => void>();
    private unwatch: (() => void) | null = null;
    private picker: FramePicker<T> | null = null;
    private frameTimes: number[] = [];
    /** Counts starts, so that a late answer of an old start is ignored. */
    private run = 0;

    constructor(private readonly deps: CaptureDeps<T>) {}

    getState = (): CaptureState<T> => this.state;

    subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    };

    /** Ask for the camera and show the preview. */
    async start(): Promise<void> {
        if (!["asking", "blocked", "no-camera", "failed", "done"].includes(this.state.status)) {
            return;
        }
        const run = ++this.run;
        this.set({ status: "starting" });
        const mediaDevices = this.deps.mediaDevices();
        if (!mediaDevices?.getUserMedia) {
            this.set({ status: "no-camera" });
            return;
        }
        let stream: MediaStream;
        try {
            stream = await mediaDevices.getUserMedia({
                video: { facingMode: "user" },
                audio: false,
            });
        } catch (error) {
            if (run === this.run) this.set({ status: errorState(error) });
            return;
        }
        if (run !== this.run) {
            stopStream(stream);
            return;
        }
        this.stream = stream;
        for (const track of stream.getVideoTracks()) {
            track.addEventListener("ended", () => this.lost(run), { once: true });
        }
        let source: FrameSource<T>;
        try {
            source = await this.deps.attach(stream);
        } catch {
            if (run === this.run) {
                this.stopCamera();
                this.set({ status: "failed" });
            }
            return;
        }
        if (run !== this.run) {
            // The capture was stopped while the video was starting: this source is not used.
            source.detach();
            return;
        }
        this.source = source;
        // Measure the light first: a listener can start the recording as soon as this is ready.
        this.set({ status: "ready", tooDark: this.isDark() });
        this.checkLight(run);
    }

    /** Count down, then record 3 seconds. Only when ready and not too dark. */
    record(): void {
        if (this.state.status !== "ready" || this.state.tooDark) return;
        this.clearTimers();
        const run = this.run;
        this.set({ status: "countdown", step: COUNTDOWN[0] });
        COUNTDOWN.slice(1).forEach((step, i) => {
            this.after((i + 1) * STEP_MS, () => this.set({ status: "countdown", step }));
        });
        this.after(COUNTDOWN.length * STEP_MS, () => this.startRecording(run));
    }

    /** A copy of the preview now, or null if the camera is not ready. The caller must free it. */
    peek(): T | null {
        if (this.state.status !== "ready" || !this.source || this.source.luma() === null)
            return null;
        return this.source.copy();
    }

    /** Stop the camera and go back to the first screen. The controller can start again. */
    dispose(): void {
        this.run += 1;
        this.stopCamera();
        this.set({ status: "asking" });
    }

    private startRecording(run: number): void {
        const source = this.source;
        if (!source || run !== this.run) return;
        const start = this.deps.now();
        const release = this.deps.release ?? (() => {});
        this.picker = new FramePicker<T>(
            start,
            { durationMs: RECORD_MS, intervalMs: FRAME_INTERVAL_MS },
            release,
        );
        this.frameTimes = [];
        this.set({ status: "recording", secondsLeft: RECORD_MS / STEP_MS });
        this.unwatch = source.watch((time) => {
            this.frameTimes.push(time);
            this.picker?.offer(time, () => source.copy());
        });
        for (let second = 1; second <= RECORD_MS / STEP_MS; second += 1) {
            this.after(second * STEP_MS, () =>
                this.set({ status: "recording", secondsLeft: RECORD_MS / STEP_MS - second }),
            );
        }
        // Half an interval more, so that a frame just after the last time can still be picked.
        this.after(RECORD_MS + FRAME_INTERVAL_MS / 2, () => this.finish(run));
    }

    private finish(run: number): void {
        if (run !== this.run || !this.picker) return;
        const picks = this.picker.finish();
        const frameTimes = this.frameTimes;
        this.picker = null;
        this.stopCamera();
        this.set({ status: "done", picks, frameTimes });
    }

    private isDark(): boolean {
        const luma = this.source?.luma() ?? null;
        return luma !== null && isTooDark(luma);
    }

    private checkLight(run: number): void {
        if (run !== this.run || this.state.status !== "ready") return;
        const tooDark = this.isDark();
        if (tooDark !== this.state.tooDark) this.set({ status: "ready", tooDark });
        this.after(LIGHT_CHECK_MS, () => this.checkLight(run));
    }

    /** The camera stopped by itself, for example it was unplugged. */
    private lost(run: number): void {
        if (run !== this.run || this.state.status === "done") return;
        this.run += 1;
        this.stopCamera();
        this.set({ status: "failed" });
    }

    private stopCamera(): void {
        this.clearTimers();
        this.unwatch?.();
        this.unwatch = null;
        if (this.picker) {
            const release = this.deps.release ?? (() => {});
            for (const pick of this.picker.finish()) if (pick.item !== null) release(pick.item);
            this.picker = null;
        }
        this.source?.detach();
        this.source = null;
        if (this.stream) stopStream(this.stream);
        this.stream = null;
    }

    /** Run after a delay. A fired timer is forgotten, so checks while ready do not pile up. */
    private after(ms: number, run: () => void): void {
        const setTimer = this.deps.setTimer ?? defaultTimer;
        const timer = { fired: false, cancel: () => {} };
        timer.cancel = setTimer(() => {
            timer.fired = true;
            this.timers.delete(timer.cancel);
            run();
        }, ms);
        if (!timer.fired) this.timers.add(timer.cancel);
    }

    private clearTimers(): void {
        for (const cancel of this.timers) cancel();
        this.timers.clear();
    }

    private set(state: CaptureState<T>): void {
        this.state = state;
        for (const listener of this.listeners) listener();
    }
}

function stopStream(stream: MediaStream): void {
    for (const track of stream.getTracks()) track.stop();
}
