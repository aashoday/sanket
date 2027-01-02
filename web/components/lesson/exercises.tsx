"use client";

import { cn } from "cn";
import { Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { PlayerState } from "@/lib/avatar/state";
import type { MatchPairs, SignIt, WhichClip, WhichSign } from "@/lib/lesson/plan";
import type { Answer } from "@/lib/lesson/run";
import {
    allPaired,
    clipOfWord,
    matchAnswer,
    NO_PICKS,
    pickClip,
    pickWord,
    type MatchPicks,
} from "@/lib/lesson/screen";
import { CaptureView, StopCard } from "../capture/camera-capture";
import { HANDS_HIDDEN } from "../practice/sign-practice";
import { usePractice } from "../practice/use-practice";
import { Button } from "../ui/button";
import { Toggle } from "../ui/toggle";
import { ChoiceList, ClipPicture, ExerciseClip, type LessonSign } from "./exercise-parts";

/** What every exercise screen gets. */
type Common = {
    /** The signs of the lesson by slug. */
    signs: ReadonlyMap<string, LessonSign>;
    /** The address of the avatar model, or null. */
    model: string | null;
    /** After the answer, the screen stays, but nothing can change. */
    locked: boolean;
    onAnswer: (answer: Answer) => void;
    /** Goes on without an answer. A skip is not a wrong answer. */
    onSkip: () => void;
};

/** An exercise fills the screen: the pictures take the height that is left. */
const SCREEN = "flex flex-1 flex-col gap-2 tall:gap-4";

type ClipLoad = "loading" | "error" | "loaded";

/**
 * How each clip on the screen is loading. Until every one has loaded, the learner has not seen it
 * and could only guess, so the screen does not let them check: `loading` says so while one still
 * loads, and `broken` is true while one did not load ("Try again" is on its picture).
 */
function useClipLoads() {
    const [loads, setLoads] = useState<ReadonlyMap<string, ClipLoad>>(() => new Map());
    const watch = (slug: string) => (status: PlayerState["status"]) => {
        const load: ClipLoad =
            status === "loading" ? "loading" : status === "error" ? "error" : "loaded";
        setLoads((old) => (old.get(slug) === load ? old : new Map(old).set(slug, load)));
    };
    const all = [...loads.values()];
    const waiting = all.filter((load) => load === "loading").length;
    return {
        broken: all.includes("error"),
        loading:
            waiting === 0 ? null : `Wait for the ${all.length > 1 ? "clips" : "clip"} to load.`,
        watch,
    };
}

/** "Pause" and "0.5×" for all the pictures of one question. The pictures repeat until a pause. */
function usePictureSpeed() {
    const [paused, setPaused] = useState(false);
    const [slow, setSlow] = useState(false);
    const controls = (
        <div className="flex shrink-0 gap-2">
            <Toggle pressed={paused} onPressedChange={setPaused}>
                Pause
            </Toggle>
            <Toggle aria-label="0.5× speed" pressed={slow} onPressedChange={setSlow}>
                0.5×
            </Toggle>
        </div>
    );
    return { speed: paused ? 0 : slow ? 0.5 : 1, controls };
}

function signOf(signs: Common["signs"], slug: string): LessonSign {
    const sign = signs.get(slug);
    if (!sign) throw new RangeError(`The lesson has no sign "${slug}".`);
    return sign;
}

/**
 * The end of the screen: one big button, and a line above it that says why it waits. It is under the
 * answers and never over them. The line keeps its height, so that nothing moves when it is empty.
 */
function CheckBar({
    ready,
    locked,
    waiting,
    onCheck,
    broken = false,
    loading = null,
    onSkip,
}: {
    ready: boolean;
    locked: boolean;
    waiting: string;
    onCheck: () => void;
    /** A clip did not load: there is no Check, only a skip. */
    broken?: boolean;
    /** A clip has not loaded yet: what to say. Check waits, and a skip is offered. */
    loading?: string | null;
    onSkip?: () => void;
}) {
    if (locked) return null;
    if (broken) {
        return (
            <div className="mt-auto grid gap-2 text-center">
                <p>
                    A clip did not load, so you cannot answer this one. Choose “Try again” on the
                    avatar, or skip it. A skip is not a wrong answer.
                </p>
                <Button variant="outline" size="lg" className="min-h-14 text-lg" onClick={onSkip}>
                    Skip this question
                </Button>
            </div>
        );
    }
    return (
        <div className="mt-auto grid gap-2 text-center">
            <p className="h-5 text-sm text-muted-foreground">
                {loading ?? (ready ? null : waiting)}
            </p>
            <div className="flex gap-2">
                {loading !== null && (
                    <Button variant="outline" size="lg" className="min-h-14" onClick={onSkip}>
                        Skip this question
                    </Button>
                )}
                <Button
                    size="lg"
                    className="min-h-14 flex-1 text-lg"
                    disabled={!ready || loading !== null}
                    onClick={onCheck}
                >
                    Check
                </Button>
            </div>
        </div>
    );
}

/** 1 "Which sign is this?": watch one clip, choose the word from 4. */
export function WhichSignScreen({
    exercise,
    signs,
    model,
    locked,
    onAnswer,
    onSkip,
    picture,
}: Common & {
    exercise: WhichSign;
    /** The height of the picture, on a page that can scroll. The default fills the screen. */
    picture?: string;
}) {
    const [chosen, setChosen] = useState<string | null>(null);
    const { broken, loading, watch } = useClipLoads();
    return (
        <div className={SCREEN}>
            <ExerciseClip
                sign={signOf(signs, exercise.sign)}
                model={model}
                label="The avatar signs a word"
                // The steps would give the answer away.
                steps={false}
                onStatus={watch(exercise.sign)}
                picture={picture}
            />
            <ChoiceList
                legend="Which sign is this?"
                options={exercise.options.map((slug) => ({
                    value: slug,
                    label: signOf(signs, slug).word,
                }))}
                chosen={chosen}
                onChoose={setChosen}
                disabled={locked}
            />
            <CheckBar
                ready={chosen !== null}
                locked={locked}
                waiting="Choose an answer first"
                onCheck={() => chosen && onAnswer({ kind: "choice", choice: chosen })}
                broken={broken}
                loading={loading}
                onSkip={onSkip}
            />
        </div>
    );
}

/** 2 "Which clip shows the word?": read the word, watch the 4 avatars, choose one. */
export function WhichClipScreen({
    exercise,
    signs,
    model,
    locked,
    onAnswer,
    onSkip,
}: Common & { exercise: WhichClip }) {
    const [chosen, setChosen] = useState<string | null>(null);
    const { speed, controls } = usePictureSpeed();
    const { broken, loading, watch } = useClipLoads();
    return (
        <div className={SCREEN}>
            <div className="flex items-center justify-between gap-3">
                <p className="leading-tight">Pick the one that shows the word.</p>
                {controls}
            </div>
            <ChoiceList
                legend={`Which clip shows “${signOf(signs, exercise.sign).word}”?`}
                options={exercise.options.map((slug, i) => ({
                    value: slug,
                    label: `Clip ${i + 1}`,
                }))}
                chosen={chosen}
                onChoose={setChosen}
                disabled={locked}
                picture={({ value }, i) => (
                    <ClipPicture
                        sign={signOf(signs, value)}
                        model={model}
                        label={`The avatar signs clip ${i + 1}`}
                        speed={speed}
                        onStatus={watch(value)}
                        onPress={locked ? undefined : () => setChosen(value)}
                    />
                )}
            />
            <CheckBar
                ready={chosen !== null}
                locked={locked}
                waiting="Choose a clip first"
                onCheck={() => chosen && onAnswer({ kind: "choice", choice: chosen })}
                broken={broken}
                loading={loading}
                onSkip={onSkip}
            />
        </div>
    );
}

/** One tile of "Match the pairs". It says its state in words, not only in colour. */
function Tile({
    pressed,
    matched,
    disabled,
    onClick,
    children,
    label,
    picture,
}: {
    pressed: boolean;
    matched: boolean;
    disabled: boolean;
    onClick: () => void;
    children: React.ReactNode;
    label: string;
    /** Over the button, in the same tile. */
    picture?: React.ReactNode;
}) {
    const button = (
        <button
            type="button"
            aria-pressed={pressed}
            aria-label={label}
            disabled={disabled}
            onClick={onClick}
            className={cn(
                "flex min-h-12 w-full items-center justify-between gap-2 py-1.5 text-left text-lg leading-tight font-bold wrap-anywhere focus-visible:outline-none disabled:cursor-default",
                // Room for the word of a pair, so that the picture keeps its height.
                picture ? "min-h-15 px-2 sm:px-4" : "flex-1 px-4",
            )}
        >
            {children}
        </button>
    );
    return (
        <div
            className={cn(
                "flex flex-col overflow-hidden rounded-xl border-2 bg-card has-focus-visible:ring-3 has-focus-visible:ring-ring",
                pressed
                    ? "border-primary bg-accent"
                    : matched
                      ? // Not the colour of a right answer: the engine decides that after "Check".
                        "border-foreground/50 bg-muted"
                      : "border-input",
            )}
        >
            {picture}
            {button}
        </div>
    );
}

/** 3 "Match the pairs": tap an avatar, then tap its word. */
export function MatchScreen({
    exercise,
    signs,
    model,
    locked,
    onAnswer,
    onSkip,
}: Common & { exercise: MatchPairs }) {
    const [picks, setPicks] = useState<MatchPicks>(NO_PICKS);
    const { broken, loading, watch } = useClipLoads();
    const { speed, controls } = usePictureSpeed();
    const clipName = (slug: string) => `Clip ${exercise.clips.indexOf(slug) + 1}`;
    const word = (slug: string) => signOf(signs, slug).word;
    const done = allPaired(picks, exercise);
    const count = Object.keys(picks.pairs).length;
    return (
        <div className={SCREEN}>
            <div className="flex min-h-15 items-center justify-between gap-3">
                <p aria-live="polite" className="leading-tight">
                    {picks.clip !== null
                        ? `Now tap the word for ${clipName(picks.clip)}.`
                        : count === 0
                          ? "Tap a clip, then tap its word."
                          : `${count} of ${exercise.clips.length} pairs matched.${locked ? "" : " Tap a clip again to change its word."}`}
                </p>
                {controls}
            </div>
            {/* The clips in a row and the words under them: on a phone, all are on one screen. */}
            <div className="flex flex-1 flex-col gap-3">
                <div
                    role="group"
                    aria-label="Clips"
                    className="grid flex-1 auto-rows-fr grid-cols-3 gap-2 sm:gap-3"
                >
                    {exercise.clips.map((slug) => {
                        const given = picks.pairs[slug];
                        return (
                            <Tile
                                key={slug}
                                pressed={picks.clip === slug}
                                matched={given !== undefined}
                                disabled={locked}
                                label={
                                    given === undefined
                                        ? clipName(slug)
                                        : `${clipName(slug)}, matched with ${word(given)}`
                                }
                                onClick={() => setPicks(pickClip(picks, slug))}
                                picture={
                                    <ClipPicture
                                        sign={signOf(signs, slug)}
                                        model={model}
                                        label={`The avatar signs ${clipName(slug)}`}
                                        speed={speed}
                                        onStatus={watch(slug)}
                                        onPress={
                                            locked
                                                ? undefined
                                                : () => setPicks(pickClip(picks, slug))
                                        }
                                    />
                                }
                            >
                                <span className="grid gap-0.5">
                                    <span className="flex items-center gap-1">
                                        {clipName(slug)}
                                        {given !== undefined && (
                                            <Check aria-hidden="true" className="size-4" />
                                        )}
                                    </span>
                                    {given !== undefined && (
                                        <span className="text-sm leading-tight font-normal max-[22.4rem]:text-xs">
                                            {word(given)}
                                        </span>
                                    )}
                                </span>
                            </Tile>
                        );
                    })}
                </div>
                <div role="group" aria-label="Words" className="grid gap-2 sm:grid-cols-3 sm:gap-3">
                    {exercise.words.map((slug) => {
                        const owner = clipOfWord(picks, slug);
                        return (
                            <Tile
                                key={slug}
                                pressed={false}
                                matched={owner !== null}
                                disabled={locked || picks.clip === null}
                                label={
                                    owner === null
                                        ? word(slug)
                                        : `${word(slug)}, matched with ${clipName(owner)}`
                                }
                                onClick={() => setPicks(pickWord(picks, slug))}
                            >
                                <span>{word(slug)}</span>
                                {owner !== null && <Check aria-hidden="true" className="size-5" />}
                            </Tile>
                        );
                    })}
                </div>
            </div>
            <CheckBar
                ready={done}
                locked={locked}
                waiting="Match every clip first"
                onCheck={() => onAnswer({ kind: "match", pairs: matchAnswer(picks) })}
                broken={broken}
                loading={loading}
                onSkip={onSkip}
            />
        </div>
    );
}

/** The camera part of "Sign it yourself". It gives its result to the lesson once. */
function SignItCamera({
    sign,
    onAnswer,
}: {
    sign: LessonSign & { includeClass: string };
    onAnswer: Common["onAnswer"];
}) {
    // The lesson gives its own XP, so the check is not saved as Practice.
    const { camera, state, practice, videoRef } = usePractice(sign, { save: false });
    const given = useRef(false);
    const outcome = state.step === "result" ? state.result.outcome : null;
    useEffect(() => {
        if (outcome === null || given.current) return;
        given.current = true;
        onAnswer({ kind: "sign-it", outcome });
    }, [outcome, onAnswer]);

    if (state.step === "checker-failed") {
        return (
            <StopCard
                heading="The sign checker did not start"
                actions={
                    <Button size="lg" onClick={() => practice.retryChecker()}>
                        Try again
                    </Button>
                }
            >
                <p>You can try again, or skip this exercise. Your progress is safe.</p>
            </StopCard>
        );
    }
    return (
        <CaptureView
            state={camera}
            videoRef={videoRef}
            onStart={() => practice.turnOn()}
            onRecord={practice.record}
            hint={state.step === "camera" && state.handsHidden ? HANDS_HIDDEN : null}
            busy={state.step === "loading" ? "Getting ready…" : undefined}
            // A link to Learn would close the lesson and lose its answers. "Skip" is under it.
            leave={false}
        >
            {state.step === "checking" ? (
                <Button size="lg" className="min-h-14 text-lg" disabled>
                    Checking…
                </Button>
            ) : undefined}
        </CaptureView>
    );
}

/** 4 "Sign it yourself": copy the avatar to the camera. The learner can always skip it. */
export function SignItScreen({
    exercise,
    signs,
    model,
    locked,
    onAnswer,
    onSkip,
    checkerReady,
}: Common & { exercise: SignIt; checkerReady: boolean }) {
    const sign = signOf(signs, exercise.sign);
    return (
        <div className={SCREEN}>
            <p className="leading-tight">
                Copy the avatar: <strong className="font-heading text-2xl">{sign.word}</strong>
            </p>
            <ExerciseClip
                sign={sign}
                model={model}
                label={`The avatar signs “${sign.word}”`}
                picture="min-h-48 flex-1"
            />
            {/* After the answer, the camera stops. */}
            {!locked &&
                (checkerReady && sign.includeClass !== null ? (
                    <SignItCamera
                        sign={{ ...sign, includeClass: sign.includeClass }}
                        onAnswer={onAnswer}
                    />
                ) : (
                    <div className="rounded-xl bg-muted p-5">
                        <h3 className="text-xl font-extrabold">
                            The camera check is not ready yet
                        </h3>
                        <p className="mt-1">
                            We are adding the sign checker to this site now. Skip this one for now.
                        </p>
                    </div>
                ))}
            {!locked && (
                <div className="mt-auto grid">
                    <Button variant="ghost" size="lg" onClick={onSkip}>
                        Skip: I have no camera now
                    </Button>
                </div>
            )}
        </div>
    );
}
