"use client";

import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import type { CaptureState } from "@/lib/capture/controller";
import type { PracticeState } from "@/lib/practice/controller";
import { CHECKER_MB } from "@/lib/practice/download";
import type { PracticeSign } from "@/lib/practice/signs";
import type { PracticeOutcome } from "@/lib/progress/state";
import { playCue, type Cue } from "@/lib/sound";
import { SignClip } from "../avatar/sign-clip";
import { CaptureView, StopCard } from "../capture/camera-capture";
import { Feather } from "../feather";
import { MorCircle } from "../mor";
import { PageHeading } from "../page-heading";
import { Button, buttonVariants } from "../ui/button";
import { ReviewChip } from "../ui/review-chip";
import styles from "./practice.module.css";
import { ResultCard } from "./result-card";
import { usePractice } from "./use-practice";

/** The hint when the checker sees no hands. A lesson ("Sign it yourself") shows it too. */
export const HANDS_HIDDEN = {
    heading: "We can’t see both hands",
    body: "Step back a little so your face and both hands fit inside the dotted line.",
};

/** The place, the angle and the colour of each feather, like Mor's open tail. */
const TAIL = [
    { angle: -62, colour: "yellow" },
    { angle: -31, colour: "teal" },
    { angle: 0, colour: "mint" },
    { angle: 31, colour: "yellow" },
    { angle: 62, colour: "teal" },
] as const;

function Checking() {
    return (
        <div className="grid justify-items-center gap-4">
            <svg viewBox="-300 -320 600 330" aria-hidden="true" className="w-56 max-w-full">
                {TAIL.map(({ angle, colour }, i) => (
                    <g
                        key={angle}
                        className={styles.feather}
                        style={{ "--i": i } as React.CSSProperties}
                    >
                        <g transform={`rotate(${angle}) translate(0 -235)`}>
                            <Feather colour={colour} />
                        </g>
                    </g>
                ))}
            </svg>
            <span className="font-heading text-3xl font-extrabold">Checking your sign…</span>
        </div>
    );
}

function Loading({ percent }: { percent: number }) {
    return (
        <div className="grid w-full max-w-90 gap-3">
            {/* A changing number would be read out all the time, so only the bar has it. */}
            <p className="font-heading text-3xl leading-tight font-extrabold">
                Getting Sanket ready… {percent}%
            </p>
            <p>
                Downloading the sign checker (about {CHECKER_MB} MB). This happens only the first
                time.
            </p>
            <div
                role="progressbar"
                aria-label="Getting Sanket ready"
                aria-valuenow={percent}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-3 overflow-hidden rounded-full bg-white/20"
            >
                <div
                    className="h-full rounded-full bg-saffron transition-[width]"
                    style={{ width: `${percent}%` }}
                />
            </div>
        </div>
    );
}

const RESULT_CUES: Record<PracticeOutcome, Cue> = {
    looks_like: "right",
    does_not_look_like: "not-this-time",
    not_sure: "not-sure",
};

/** What a screen reader says while the learner waits. Without the percent, which changes often. */
const SPOKEN: Partial<Record<PracticeState["step"], string>> = {
    loading: "Getting Sanket ready…",
    checking: "Checking your sign…",
};

/** The sound of the moment, or null. Every one goes with something on the screen. */
function cueOf(camera: CaptureState<unknown>, state: PracticeState): Cue | null {
    if (state.step === "result") return RESULT_CUES[state.result.outcome];
    if (state.step === "checking") return "record-stop";
    if (camera.status === "recording") return "record-start";
    if (camera.status === "countdown" && camera.step !== "Get ready") return "countdown";
    return null;
}

/** The addresses of the avatar and of the clip of the sign. */
export type PracticeAvatar = { model: string; clip: string };

function CopyTheSign({
    sign: { slug, word },
    avatar,
}: {
    sign: PracticeSign;
    avatar: PracticeAvatar | null;
}) {
    return (
        <section aria-labelledby="copy">
            {/* On a phone, the pictures say it, and the space is for them. */}
            <h2 id="copy" className="mb-3 text-2xl font-extrabold max-lg:sr-only">
                Copy the avatar
            </h2>
            {avatar ? (
                <SignClip
                    slug={slug}
                    label={`The avatar signs “${word}”`}
                    model={avatar.model}
                    clip={avatar.clip}
                    // On a phone: what is left after the header, the tabs and the camera button.
                    picture="h-[clamp(9rem,100dvh-32.5rem,24rem)] lg:h-[min(24rem,50dvh)] lg:min-h-56"
                />
            ) : (
                <div className="flex items-center gap-5 rounded-xl bg-muted p-4 lg:aspect-[4/3] lg:flex-col lg:justify-center lg:text-center">
                    <MorCircle mood="think" className="w-16 shrink-0 lg:w-44" />
                    <p className="max-w-[34ch]">
                        The avatar clip of “{word}” is not ready yet. If you know this sign, you can
                        practise it now.
                    </p>
                </div>
            )}
        </section>
    );
}

function Steps({ steps }: { steps: readonly string[] }) {
    return (
        <section aria-labelledby="steps">
            <h2 id="steps" className="text-2xl font-extrabold">
                How to sign it
            </h2>
            <ol className="mt-3 list-decimal space-y-2 rounded-xl bg-muted p-6 pl-11 text-lg">
                {steps.map((step) => (
                    <li key={step}>{step}</li>
                ))}
            </ol>
        </section>
    );
}

function You({ sign, hasClip }: { sign: PracticeSign; hasClip: boolean }) {
    const { camera, state, practice, videoRef } = usePractice(sign);
    const cue = cueOf(camera, state);
    // Each number of the countdown has its own sound.
    const moment = camera.status === "countdown" ? camera.step : state.step;
    useEffect(() => {
        if (cue) playCue(cue);
    }, [cue, moment]);

    // The button that the learner pressed goes away, so keep the focus here.
    const area = useRef<HTMLDivElement>(null);
    const keepFocus = () => area.current?.focus({ preventScroll: true });

    // The camera picture is higher than the card it replaces. On a phone, bring the record button
    // onto the screen.
    const live = camera.status === "ready";
    useEffect(() => {
        if (live) area.current?.scrollIntoView?.({ block: "nearest" });
    }, [live]);

    const { step } = state;
    const screen =
        step === "checker-failed" ? (
            <StopCard
                heading="The sign checker did not start"
                actions={
                    <>
                        <Button
                            size="lg"
                            onClick={() => {
                                keepFocus();
                                practice.retryChecker();
                            }}
                        >
                            Try again
                        </Button>
                        <Link
                            href="/learn"
                            className={buttonVariants({ variant: "outline", size: "lg" })}
                        >
                            Learn instead
                        </Link>
                    </>
                }
            >
                <p>
                    The download may have stopped, or this browser may not work with it. Your
                    progress is safe.
                </p>
                <p>Tip: an up-to-date Chrome, Edge, Firefox or Safari works best.</p>
            </StopCard>
        ) : (
            <CaptureView
                state={camera}
                videoRef={videoRef}
                onStart={() => {
                    keepFocus();
                    practice.turnOn();
                }}
                onRecord={practice.record}
                hint={step === "camera" && state.handsHidden ? HANDS_HIDDEN : null}
                busy={step === "loading" ? "Getting ready…" : undefined}
                cover={
                    step === "loading" ? (
                        <Loading percent={state.percent} />
                    ) : step === "checking" ? (
                        <Checking />
                    ) : undefined
                }
            >
                {step === "checking" ? (
                    <Button size="lg" className="min-h-14 text-lg" disabled>
                        Checking…
                    </Button>
                ) : step === "result" ? (
                    <>
                        <ResultCard result={state.result} word={sign.word} hasClip={hasClip} />
                        <div className="flex flex-wrap gap-3">
                            <Button
                                size="lg"
                                onClick={() => {
                                    keepFocus();
                                    practice.again();
                                }}
                            >
                                Try again
                            </Button>
                            <Link
                                href="/practice"
                                className={buttonVariants({ variant: "outline", size: "lg" })}
                            >
                                Next sign
                            </Link>
                        </div>
                    </>
                ) : undefined}
            </CaptureView>
        );
    return (
        <div ref={area} tabIndex={-1} className="scroll-mt-18 scroll-mb-20 outline-none">
            {/* Always here: a screen reader can miss a status that comes with its words. */}
            <p role="status" data-testid="spoken" className="sr-only">
                {SPOKEN[step]}
            </p>
            {screen}
        </div>
    );
}

/** The files of the checker are not on every site (lib/practice/ready.ts). Do not ask for the camera then. */
function NotReady() {
    return (
        <StopCard
            alert={false}
            heading="The camera check is not ready yet"
            actions={
                <Link href="/learn" className={buttonVariants({ size: "lg" })}>
                    Go to Learn
                </Link>
            }
        >
            <p>We are adding the sign checker to this site now. Then you can practise here.</p>
        </StopCard>
    );
}

/** Practice, step 2: sign one chosen sign to the camera and get a result. */
export function SignPractice({
    sign,
    checkerReady,
    avatar = null,
}: {
    sign: PracticeSign;
    checkerReady: boolean;
    /** Null while the sign has no clip. */
    avatar?: PracticeAvatar | null;
}) {
    return (
        <div>
            <Link
                href="/practice"
                className="inline-flex min-h-target items-center gap-1.5 pr-3 font-bold"
            >
                <ChevronLeft aria-hidden="true" className="size-5" />
                All signs
            </Link>
            <PageHeading>{sign.word}</PageHeading>
            <div className="mt-2 md:mt-3">
                <ReviewChip reviewed={sign.reviewed} />
            </div>
            <div className="mt-3 grid items-start gap-3 md:mt-6 md:gap-6 lg:grid-cols-2 lg:gap-8">
                {avatar || sign.steps.length === 0 ? (
                    <CopyTheSign sign={sign} avatar={avatar} />
                ) : (
                    <Steps steps={sign.steps} />
                )}
                <section aria-labelledby="you">
                    <h2 id="you" className="mb-3 text-2xl font-extrabold max-lg:sr-only">
                        You
                    </h2>
                    {checkerReady ? <You sign={sign} hasClip={avatar !== null} /> : <NotReady />}
                </section>
                {avatar && sign.steps.length > 0 && <Steps steps={sign.steps} />}
            </div>
        </div>
    );
}
