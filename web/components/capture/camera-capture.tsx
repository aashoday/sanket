"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode, type Ref } from "react";
import { cn } from "cn";

import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { CaptureState } from "@/lib/capture/controller";
import { RECORD_MS } from "@/lib/capture/schedule";
import { useCapture } from "@/lib/capture/use-capture";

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
    retry: string;
    other: string;
};

const ERRORS: Record<"asking" | "blocked" | "no-camera" | "failed", ErrorCopy> = {
    asking: {
        heading: "Sanket needs your camera",
        body: (
            <>
                <p>
                    To check your sign, Sanket looks at your hands through the camera for 3 seconds.
                </p>
                <p>
                    Next, your browser will ask if Sanket can use the camera. Choose{" "}
                    <strong>Allow</strong>.
                </p>
                <p>You can turn it off at any time.</p>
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

const TOO_DARK = {
    heading: "It is too dark",
    body: "Turn on a light or face a window. Sanket needs to see your hands clearly.",
};

type ViewProps<T> = {
    state: CaptureState<T>;
    videoRef?: Ref<HTMLVideoElement>;
    onStart?: () => void;
    onRecord?: () => void;
};

/** The screens of the capture for one state. It holds no state itself. */
export function CaptureView<T>({ state, videoRef, onStart, onRecord }: ViewProps<T>) {
    const live = ["ready", "countdown", "recording"].includes(state.status);
    const error = state.status in ERRORS ? ERRORS[state.status as keyof typeof ERRORS] : null;
    return (
        <div className="flex flex-col gap-4">
            {error && (
                <Card
                    role={state.status === "asking" ? undefined : "alert"}
                    className="flex flex-col gap-3"
                >
                    <h2 className="text-xl font-bold">{error.heading}</h2>
                    <div className="flex flex-col gap-2 text-muted-foreground">{error.body}</div>
                    <div className="flex flex-wrap gap-2">
                        <Button onClick={onStart}>{error.retry}</Button>
                        <Link href="/learn" className={buttonVariants({ variant: "outline" })}>
                            {error.other}
                        </Link>
                    </div>
                </Card>
            )}
            {state.status === "starting" && (
                <p role="status" className="text-muted-foreground">
                    Waiting for the camera…
                </p>
            )}
            <div
                className={cn(
                    "relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-stage",
                    !live && "hidden",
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
                <span className="absolute top-2 left-2 rounded-full bg-black/60 px-3 py-1 text-[13px] font-bold text-white">
                    {TEXTS.badge}
                </span>
                {state.status === "countdown" && (
                    <div
                        role="status"
                        className="absolute inset-0 grid place-items-center bg-black/40"
                    >
                        <span
                            key={state.step}
                            className="text-5xl font-bold text-white motion-safe:animate-in motion-safe:zoom-in-50"
                        >
                            {state.step}
                        </span>
                    </div>
                )}
                {state.status === "recording" && <RecordingBar secondsLeft={state.secondsLeft} />}
            </div>
            {live && <p className="text-muted-foreground">{TEXTS.hint}</p>}
            {state.status === "ready" && state.tooDark && (
                <Card role="alert" className="flex flex-col gap-1">
                    <h2 className="text-lg font-bold">{TOO_DARK.heading}</h2>
                    <p className="text-muted-foreground">{TOO_DARK.body}</p>
                </Card>
            )}
            {live && (
                <Button
                    size="lg"
                    onClick={onRecord}
                    disabled={state.status !== "ready" || state.tooDark}
                >
                    {state.status === "countdown"
                        ? TEXTS.countdownBusy
                        : state.status === "recording"
                          ? TEXTS.recordingBusy
                          : TEXTS.record}
                </Button>
            )}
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
                    className="absolute top-2 right-2 rounded-full bg-destructive px-3 py-1 text-[13px] font-bold text-white"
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
