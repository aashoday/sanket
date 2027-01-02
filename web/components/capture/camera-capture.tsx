"use client";

import { Lock } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, type ReactNode, type Ref } from "react";
import { cn } from "cn";

import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { CaptureState } from "@/lib/capture/controller";
import { RECORD_MS } from "@/lib/capture/schedule";
import { useCapture } from "@/lib/capture/use-capture";
import { CHECKER_MB } from "@/lib/practice/download";

/** The texts of docs/web/design.md, "All Practice texts". */
export const TEXTS = {
    hint: "Keep your face and both hands inside the dotted line",
    badge: "Your video stays on your device",
    record: "Record 3 seconds",
    countdownBusy: "Get ready…",
    recordingBusy: "Recording…",
} as const;

type ErrorCopy = {
    heading: string;
    body: ReactNode;
    /** Comes under the buttons, so that they are on the screen of a phone. */
    more?: ReactNode;
    retry: string;
    other: string;
};

const ERRORS: Record<"asking" | "blocked" | "no-camera" | "failed", ErrorCopy> = {
    asking: {
        heading: "Sanket needs your camera",
        body: (
            <p>To check your sign, Sanket looks at your hands through the camera for 3 seconds.</p>
        ),
        more: (
            <>
                <p>
                    Next, your browser will ask if Sanket can use the camera. Choose{" "}
                    <strong>Allow</strong>.
                </p>
                <p>You can turn it off at any time.</p>
                <p>
                    The first time, Sanket also downloads the sign checker (about {CHECKER_MB} MB).
                </p>
            </>
        ),
        retry: "Turn on camera",
        other: "Not now: keep learning",
    },
    blocked: {
        heading: "Camera is blocked",
        body: (
            <>
                <p>Sanket can&apos;t use your camera because it is turned off for this website.</p>
                <ol className="list-decimal pl-5">
                    <li>Click the lock icon next to the web address.</li>
                    <li>
                        Find <strong>Camera</strong> and choose <strong>Allow</strong>.
                    </li>
                    <li>Reload this page.</li>
                </ol>
            </>
        ),
        retry: "Try again",
        other: "Learn without a camera",
    },
    "no-camera": {
        heading: "No camera found",
        body: (
            <>
                <p>
                    We could not find a camera on this device. Connect one, or open Sanket on a
                    phone or laptop that has a camera.
                </p>
                <p>Learning with the avatar works without a camera.</p>
            </>
        ),
        retry: "Try again",
        other: "Go to Learn",
    },
    // Not in design.md: the camera is there and allowed, but did not start (for example
    // another app is using it). The texts are proposed in the PR of #191.
    failed: {
        heading: "The camera did not start",
        body: <p>Another app may be using it. Close that app and try again.</p>,
        retry: "Try again",
        other: "Learn without a camera",
    },
};

/**
 * "Camera is blocked" in a lesson. A reload would end the lesson and lose its answers, so it asks
 * for "Try again" and offers the lesson's "Skip" instead.
 */
const BLOCKED_IN_LESSON = (
    <>
        <p>Sanket can&apos;t use your camera because it is turned off for this website.</p>
        <ol className="list-decimal pl-5">
            <li>Click the lock icon next to the web address.</li>
            <li>
                Find <strong>Camera</strong> and choose <strong>Allow</strong>.
            </li>
            <li>
                Choose <strong>Try again</strong>.
            </li>
        </ol>
        <p>
            Do not reload the page: that ends the lesson. If the camera still does not work, skip
            this exercise.
        </p>
    </>
);

const TOO_DARK = {
    heading: "It is too dark",
    body: "Turn on a light or face a window. Sanket needs to see your hands clearly.",
};

type ViewProps<T> = {
    state: CaptureState<T>;
    videoRef?: Ref<HTMLVideoElement>;
    onStart?: () => void;
    onRecord?: () => void;
    /** Covers the camera picture, for example while the sign is checked. */
    cover?: ReactNode;
    /** Comes in the place of the hint line. It is under the picture, so it does not cover the hands. */
    hint?: { heading: string; body: string } | null;
    /** What the button says while the learner must wait for something else than the camera. */
    busy?: string;
    /** Comes in the place of the hint line and the button, for example the result. */
    children?: ReactNode;
    /**
     * Show a link to Learn on the camera cards. A lesson turns it off: leaving would lose its
     * answers, and the lesson has its own "Skip". Then "Camera is blocked" does not ask for a reload.
     */
    leave?: boolean;
};

/** A message in place of the camera picture, with what the learner can do now. */
export function StopCard({
    heading,
    children,
    actions,
    more,
    alert = true,
}: {
    heading: string;
    children: ReactNode;
    actions: ReactNode;
    /** Under the buttons. */
    more?: ReactNode;
    alert?: boolean;
}) {
    return (
        <Card
            role={alert ? "alert" : undefined}
            className="flex flex-col gap-3 rounded-xl border-0 bg-muted p-4 md:gap-4 md:p-8"
        >
            <h3 className="text-2xl leading-tight font-extrabold md:text-3xl">{heading}</h3>
            <div className="flex max-w-[52ch] flex-col gap-2.5">{children}</div>
            <div className="flex flex-wrap gap-3">{actions}</div>
            {more && <div className="flex max-w-[52ch] flex-col gap-2.5">{more}</div>}
        </Card>
    );
}

/** The screens of the capture for one state. It holds no state itself. */
export function CaptureView<T>({
    state,
    videoRef,
    onStart,
    onRecord,
    cover,
    hint,
    busy,
    children,
    leave = true,
}: ViewProps<T>) {
    const live = ["ready", "countdown", "recording"].includes(state.status);
    const error = state.status in ERRORS ? ERRORS[state.status as keyof typeof ERRORS] : null;
    const tooDark = state.status === "ready" && state.tooDark;
    return (
        <div className="flex flex-col gap-4">
            {error && !cover && (
                <StopCard
                    heading={error.heading}
                    alert={state.status !== "asking"}
                    more={error.more}
                    actions={
                        <>
                            <Button size="lg" onClick={onStart}>
                                {error.retry}
                            </Button>
                            {leave && (
                                <Link
                                    href="/learn"
                                    className={buttonVariants({ variant: "outline", size: "lg" })}
                                >
                                    {error.other}
                                </Link>
                            )}
                        </>
                    }
                >
                    {!leave && state.status === "blocked" ? BLOCKED_IN_LESSON : error.body}
                </StopCard>
            )}
            {state.status === "starting" && (
                <p role="status" className="text-muted-foreground">
                    Waiting for the camera…
                </p>
            )}
            <div
                className={cn(
                    "relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#1a2138] text-white",
                    !live && !cover && "hidden",
                )}
            >
                {/* Mirrored like a mirror; the frames themselves are not mirrored. */}
                <video
                    ref={videoRef}
                    muted
                    playsInline
                    className="size-full -scale-x-100 object-cover"
                />
                <div
                    aria-hidden
                    className="pointer-events-none absolute inset-[8%] rounded-[40%] border-4 border-dashed border-white/80"
                />
                <span className="absolute top-3 left-3 flex items-center gap-2 rounded-full bg-white py-1 pr-3.5 pl-2.5 text-sm font-semibold text-[#101a3c]">
                    <Lock aria-hidden="true" className="size-4" />
                    {TEXTS.badge}
                </span>
                {state.status === "countdown" && (
                    <div
                        role="status"
                        className="absolute inset-0 grid place-items-center bg-[#0b1024]/60"
                    >
                        <span
                            key={state.step}
                            className={cn(
                                "font-heading font-extrabold motion-safe:animate-in motion-safe:zoom-in-50",
                                state.step === "Get ready"
                                    ? "text-5xl"
                                    : "grid size-36 place-items-center rounded-full border-[7px] border-saffron text-8xl leading-none md:size-44",
                            )}
                        >
                            {state.step}
                        </span>
                    </div>
                )}
                {state.status === "recording" && <RecordingBar secondsLeft={state.secondsLeft} />}
                {tooDark && !cover && (
                    <div
                        role="alert"
                        className="absolute inset-x-3 bottom-3 rounded-lg bg-saffron px-4 py-3 text-night"
                    >
                        <strong className="block text-lg leading-tight">{TOO_DARK.heading}</strong>
                        {TOO_DARK.body}
                    </div>
                )}
                {cover && (
                    <div className="absolute inset-0 grid place-items-center bg-[#1a2138] p-5 text-center">
                        {cover}
                    </div>
                )}
            </div>
            {children ??
                (live && (
                    <>
                        {/* Always here, so that a screen reader reads a change of the words. */}
                        <div role="status">
                            {hint && state.status === "ready" ? (
                                <p className="rounded-lg bg-saffron px-4 py-3 text-night">
                                    <strong className="block text-lg leading-tight">
                                        {hint.heading}
                                    </strong>
                                    {hint.body}
                                </p>
                            ) : (
                                <p className="text-muted-foreground">{TEXTS.hint}</p>
                            )}
                        </div>
                        <Button
                            size="lg"
                            className="min-h-14 text-lg"
                            onClick={onRecord}
                            disabled={state.status !== "ready" || state.tooDark || Boolean(busy)}
                        >
                            {state.status === "countdown"
                                ? TEXTS.countdownBusy
                                : state.status === "recording"
                                  ? TEXTS.recordingBusy
                                  : (busy ?? TEXTS.record)}
                        </Button>
                    </>
                ))}
        </div>
    );
}

function RecordingBar({ secondsLeft }: { secondsLeft: number }) {
    const total = RECORD_MS / 1000;
    const percent = Math.round(((total - secondsLeft) / total) * 100);
    return (
        <>
            {secondsLeft > 0 && (
                <span
                    role="status"
                    className="absolute top-12 left-3 rounded-full bg-[#b3261e] px-3.5 py-1 text-sm font-bold text-white sm:top-3 sm:right-3 sm:left-auto"
                >
                    {secondsLeft === total ? `Recording ${secondsLeft} s` : `${secondsLeft} s`}
                </span>
            )}
            <div
                role="progressbar"
                aria-label="Recording"
                aria-valuenow={percent}
                aria-valuemin={0}
                aria-valuemax={100}
                className="absolute inset-x-0 bottom-0 h-2 bg-black/40"
            >
                <div
                    className="h-full bg-saffron motion-safe:transition-[width] motion-safe:duration-1000"
                    style={{ width: `${percent}%` }}
                />
            </div>
        </>
    );
}

/** The capture with a real camera. `onDone` gets the picked frames of each recording. */
export function CameraCapture({
    onDone,
}: {
    onDone?: (state: Extract<CaptureState<HTMLCanvasElement>, { status: "done" }>) => void;
}) {
    const { state, videoRef, start, record, again } = useCapture();
    // Each recording is given to onDone once, even if onDone changes later.
    const delivered = useRef<CaptureState<HTMLCanvasElement> | null>(null);
    useEffect(() => {
        if (state.status !== "done" || delivered.current === state) return;
        delivered.current = state;
        onDone?.(state);
    }, [state, onDone]);
    if (state.status === "done") {
        return (
            <div className="flex flex-col gap-3">
                <p role="status">Done. The camera is off.</p>
                <Button size="lg" onClick={() => void again()}>
                    Record again
                </Button>
            </div>
        );
    }
    return <CaptureView state={state} videoRef={videoRef} onStart={start} onRecord={record} />;
}
