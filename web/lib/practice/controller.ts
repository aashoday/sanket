/**
 * The Practice of one sign, without React (issue #212): the camera, the checker and the result.
 *
 * The camera has its own states (lib/capture/controller.ts). This controller loads the checker
 * when the camera is on, looks at the preview for the "We can't see both hands" hint, and checks
 * each recording. It owns every frame copy from the moment that the camera gives it.
 */
import type { CaptureController, CaptureState } from "@/lib/capture/controller";
import type { PracticeOutcome } from "@/lib/progress/state";

import type { Checker } from "./checker";
import type { CheckerSource } from "./source";

/** How often the preview is checked for hands. */
export const LOOK_MS = 600;
/** The hint shows after this many looks in a row without both hands, so that it does not flash. */
export const LOOKS_BEFORE_HINT = 3;

export type PracticeResult = { outcome: PracticeOutcome; earned: number };

export type PracticeState =
    /** The camera screens: asking, blocked, ready, countdown, recording and so on. */
    | { step: "camera"; handsHidden: boolean }
    /** The camera is on, and the checker is still on its way. `percent` is of the download. */
    | { step: "loading"; percent: number }
    | { step: "checker-failed" }
    | { step: "checking" }
    | { step: "result"; result: PracticeResult };

export type PracticeDeps<T> = {
    capture: Pick<
        CaptureController<T>,
        "getState" | "subscribe" | "start" | "record" | "dispose" | "peek"
    >;
    checker: CheckerSource<T>;
    /** The chosen sign as the model knows it, like "48. Hello". */
    includeClass: string;
    /** Saves the result and gives the XP earned. */
    onResult: (outcome: PracticeOutcome) => number;
    release: (item: T) => void;
};

export class PracticeController<T> {
    private state: PracticeState = { step: "camera", handsHidden: false };
    private readonly listeners = new Set<() => void>();
    private looks = 0;
    private timer: ReturnType<typeof setTimeout> | undefined;
    private loaded: Checker<T> | null = null;
    /** Record as soon as the camera is ready: the learner chose "Try again". */
    private recordNext = false;
    /** Counts stops, so that a late answer of an old run is ignored. */
    private run = 0;
    private captureStatus: CaptureState<T>["status"] = "asking";
    /**
     * Goes up each time that the camera changes its screen. The work of one preview (loading the
     * checker, looking for hands) stops when it changes, also if the camera is ready again.
     */
    private session = 0;

    constructor(private readonly deps: PracticeDeps<T>) {}

    readonly getState = (): PracticeState => this.state;

    readonly subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener);
        return () => void this.listeners.delete(listener);
    };

    /** Follows the camera. Returns a function that stops everything and frees all frames. */
    readonly connect = (): (() => void) => {
        const unsubscribe = this.deps.capture.subscribe(this.onCapture);
        return () => {
            unsubscribe();
            this.stop();
        };
    };

    /** "Turn on camera". Also "Try again" after a camera error. */
    readonly turnOn = (): void => {
        this.set({ step: "camera", handsHidden: false });
        void this.deps.capture.start();
    };

    readonly record = (): void => {
        if (this.state.step === "camera" && this.loaded) this.deps.capture.record();
    };

    /** "Try again" after a result: the camera starts again and records at once. */
    readonly again = (): void => {
        this.recordNext = true;
        this.turnOn();
    };

    /** "Try again" after "The sign checker did not start". */
    readonly retryChecker = (): void => {
        if (this.state.step === "checker-failed") this.turnOn();
    };

    private stop(): void {
        this.run += 1;
        this.session += 1;
        clearTimeout(this.timer);
        this.recordNext = false;
        this.loaded = null;
        this.captureStatus = "asking";
        this.deps.capture.dispose();
        this.set({ step: "camera", handsHidden: false });
    }

    private readonly onCapture = (): void => {
        const capture = this.deps.capture.getState();
        const before = this.captureStatus;
        this.captureStatus = capture.status;
        if (capture.status === before) {
            // Still ready, but the light can be different now.
            this.recordIfAsked();
            return;
        }
        this.session += 1;
        clearTimeout(this.timer);
        if (capture.status === "ready") void this.prepare();
        else if (capture.status === "done") void this.check(capture.picks);
        else {
            if (["blocked", "no-camera", "failed"].includes(capture.status)) {
                this.recordNext = false;
            }
            if (this.state.step === "loading" || this.handsHidden) {
                this.set({ step: "camera", handsHidden: false });
            }
        }
    };

    private get handsHidden(): boolean {
        return this.state.step === "camera" && this.state.handsHidden;
    }

    /** The camera is on: get the checker, then let the learner record. */
    private async prepare(): Promise<void> {
        const session = this.session;
        this.looks = 0;
        if (!this.loaded) {
            const show = (percent: number) => {
                if (session === this.session) this.set({ step: "loading", percent });
            };
            show(0);
            try {
                const checker = await this.deps.checker.get(show);
                // The camera can stop while the checker loads. Its own screen says what happened.
                if (session !== this.session) return;
                this.loaded = checker;
            } catch {
                if (session === this.session) this.fail();
                return;
            }
        }
        this.set({ step: "camera", handsHidden: false });
        this.recordIfAsked();
        if (session === this.session) this.look(session);
    }

    /** After "Try again": record now, or as soon as it is not too dark. */
    private recordIfAsked(): void {
        const capture = this.deps.capture.getState();
        if (!this.recordNext || !this.loaded) return;
        if (capture.status !== "ready" || capture.tooDark) return;
        this.recordNext = false;
        this.deps.capture.record();
    }

    /** One look at the preview, and then the next one after a pause. */
    private look(session: number): void {
        this.timer = setTimeout(async () => {
            const item = this.deps.capture.peek();
            if (item !== null && this.loaded) {
                try {
                    const hands = await this.loaded.countHands(item);
                    if (session !== this.session) return;
                    this.looks = hands === 2 ? 0 : this.looks + 1;
                    const handsHidden = this.looks >= LOOKS_BEFORE_HINT;
                    if (handsHidden !== this.handsHidden) this.set({ step: "camera", handsHidden });
                } catch {
                    if (session === this.session) this.fail();
                    return;
                }
            }
            this.look(session);
        }, LOOK_MS);
    }

    private async check(
        picks: Extract<CaptureState<T>, { status: "done" }>["picks"],
    ): Promise<void> {
        const run = this.run;
        const frames = picks.filter((pick) => pick.time !== null);
        this.set({ step: "checking" });
        let outcome: PracticeOutcome;
        if (!this.loaded || frames.length < picks.length / 2) {
            // The camera missed most of the sign.
            for (const { item } of frames) this.deps.release(item);
            outcome = "not_sure";
        } else {
            try {
                outcome = await this.loaded.check(frames, this.deps.includeClass);
            } catch {
                if (run === this.run) this.fail();
                return;
            }
        }
        // The learner can leave while the sign is checked. Then there is no result to save.
        if (run !== this.run) return;
        this.set({ step: "result", result: { outcome, earned: this.deps.onResult(outcome) } });
    }

    /** The checker does not work. Drop it, so that "Try again" starts a new one. */
    private fail(): void {
        this.loaded = null;
        this.recordNext = false;
        this.deps.checker.reset();
        this.deps.capture.dispose();
        this.set({ step: "checker-failed" });
    }

    private set(state: PracticeState): void {
        this.state = state;
        for (const listener of this.listeners) listener();
    }
}
