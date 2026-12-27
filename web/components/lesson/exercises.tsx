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
import { ChoiceList, ExerciseClip, PlayButton, type LessonSign } from "./exercise-parts";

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

type ClipLoad = "loading" | "error" | "loaded";

/**
 * How each clip that the learner played is loading. Until every one has loaded, the learner has
 * not seen it and could only guess, so the screen does not let them check: `waiting` while one
 * still loads, `broken` while one did not load. Playing another clip does not change that: a clip
 * stays "loading" or "error" until it is played again and loads ("Try again").
 */
function useClipLoads() {
    const [loads, setLoads] = useState<ReadonlyMap<string, ClipLoad>>(() => new Map());
    const watch = (slug: string) => (status: PlayerState["status"]) => {
        const load: ClipLoad =
            status === "loading" ? "loading" : status === "error" ? "error" : "loaded";
        setLoads((old) => (old.get(slug) === load ? old : new Map(old).set(slug, load)));
    };
    const all = [...loads.values()];
    const waitingFor = [...loads].filter(([, load]) => load === "loading").map(([slug]) => slug);
    return { broken: all.includes("error"), waitingFor, watch };
}

/**
 * What the screen says while a clip has not loaded yet. A clip that the learner left while it was
 * loading stops loading, so the screen names it: they play it again, or skip.
 */
export function waitNote(
    waitingFor: readonly string[],
    playing: string | null,
    clipName: (slug: string) => string,
): string | null {
    const left = waitingFor.filter((slug) => slug !== playing);
    if (left.length === 0) return waitingFor.length > 0 ? "Wait for the clip to load." : null;
    const names = left.map(clipName);
    const list =
        names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
    return `${list} did not finish loading. Play ${left.length === 1 ? "it" : "them"} again, or skip this question.`;
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function signOf(signs: Common["signs"], slug: string): LessonSign {
    const sign = signs.get(slug);
    if (!sign) throw new RangeError(`The lesson has no sign "${slug}".`);
    return sign;
}

/** The bar at the bottom: one big button, and a line under it that says why it waits. */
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
            <div className="mt-6 grid gap-2 border-t pt-4 text-center">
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
        <div className="mt-6 grid gap-2 border-t pt-4 text-center">
            <Button
                size="lg"
                className="min-h-14 text-lg"
                disabled={!ready || loading !== null}
                onClick={onCheck}
            >
                Check
            </Button>
            {loading !== null ? (
                <>
                    <p className="text-sm text-muted-foreground">{loading}</p>
                    <Button variant="outline" onClick={onSkip}>
                        Skip this question
                    </Button>
                </>
            ) : (
                !ready && <p className="text-sm text-muted-foreground">{waiting}</p>
            )}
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
}: Common & { exercise: WhichSign }) {
    const [chosen, setChosen] = useState<string | null>(null);
    const { broken, waitingFor, watch } = useClipLoads();
    return (
        <div className="grid gap-4">
            <ExerciseClip
                sign={signOf(signs, exercise.sign)}
                model={model}
                label="The avatar signs a word"
                // The steps would give the answer away.
                steps={false}
                onStatus={watch(exercise.sign)}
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
                loading={waitNote(waitingFor, exercise.sign, () => "The clip")}
                onSkip={onSkip}
            />
        </div>
    );
}

/** 2 "Which clip shows the word?": read the word, play the 4 clips, choose one. */
export function WhichClipScreen({
    exercise,
    signs,
    model,
    locked,
    onAnswer,
    onSkip,
}: Common & { exercise: WhichClip }) {
    const [chosen, setChosen] = useState<string | null>(null);
    const { broken, waitingFor, watch } = useClipLoads();
    /** Only one clip plays at a time. A new key plays it again from the start. */
    const [playing, setPlaying] = useState<{ slug: string; key: number } | null>(null);
    const name = (i: number) => `clip ${i + 1}`;
    const playingIndex = playing ? exercise.options.indexOf(playing.slug) : -1;
    return (
        <div className="grid gap-4">
            <p>Play each clip. Pick the one that shows the word.</p>
            {playing && (
                <section aria-label={`Playing ${name(playingIndex)}`}>
                    <ExerciseClip
                        key={`${playing.slug}-${playing.key}`}
                        sign={signOf(signs, playing.slug)}
                        model={model}
                        label={`The avatar signs ${name(playingIndex)}`}
                        onStatus={watch(playing.slug)}
                    />
                </section>
            )}
            <ChoiceList
                legend={`Which clip shows “${signOf(signs, exercise.sign).word}”?`}
                options={exercise.options.map((slug, i) => ({
                    value: slug,
                    label: `Clip ${i + 1}`,
                }))}
                chosen={chosen}
                onChoose={setChosen}
                disabled={locked}
                extra={({ value }, i) => (
                    <PlayButton
                        name={name(i)}
                        onPlay={() =>
                            setPlaying((old) => ({ slug: value, key: (old?.key ?? 0) + 1 }))
                        }
                    />
                )}
            />
            <CheckBar
                ready={chosen !== null}
                locked={locked}
                waiting="Choose a clip first"
                onCheck={() => chosen && onAnswer({ kind: "choice", choice: chosen })}
                broken={broken}
                loading={waitNote(waitingFor, playing?.slug ?? null, (slug) =>
                    capital(name(exercise.options.indexOf(slug))),
                )}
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
}: {
    pressed: boolean;
    matched: boolean;
    disabled: boolean;
    onClick: () => void;
    children: React.ReactNode;
    label: string;
}) {
    return (
        <button
            type="button"
            aria-pressed={pressed}
            aria-label={label}
            disabled={disabled}
            onClick={onClick}
            className={cn(
                "flex min-h-20 w-full items-center justify-between gap-2 rounded-xl border-2 bg-card px-4 py-3 text-left text-lg font-bold focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-default",
                pressed
                    ? "border-primary bg-accent"
                    : matched
                      ? // Not the colour of a right answer: the engine decides that after "Check".
                        "border-foreground/50 bg-muted"
                      : "border-input",
            )}
        >
            {children}
        </button>
    );
}

/** 3 "Match the pairs": tap a clip, then tap its word. */
export function MatchScreen({
    exercise,
    signs,
    model,
    locked,
    onAnswer,
    onSkip,
}: Common & { exercise: MatchPairs }) {
    const [picks, setPicks] = useState<MatchPicks>(NO_PICKS);
    const { broken, waitingFor, watch } = useClipLoads();
    const [playing, setPlaying] = useState<{ slug: string; key: number } | null>(null);
    const clipName = (slug: string) => `Clip ${exercise.clips.indexOf(slug) + 1}`;
    const word = (slug: string) => signOf(signs, slug).word;
    const done = allPaired(picks, exercise);
    const count = Object.keys(picks.pairs).length;
    return (
        <div className="grid gap-4">
            <p>Tap a clip, then tap its word. Tap a clip again to change its word.</p>
            {playing && (
                <section aria-label={`Playing ${clipName(playing.slug)}`}>
                    <ExerciseClip
                        key={`${playing.slug}-${playing.key}`}
                        sign={signOf(signs, playing.slug)}
                        model={model}
                        label={`The avatar signs ${clipName(playing.slug)}`}
                        onStatus={watch(playing.slug)}
                    />
                </section>
            )}
            <div className="grid grid-cols-2 gap-3">
                <div role="group" aria-label="Clips" className="grid gap-3">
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
                                onClick={() => {
                                    setPicks(pickClip(picks, slug));
                                    setPlaying((old) => ({ slug, key: (old?.key ?? 0) + 1 }));
                                }}
                            >
                                <span className="grid gap-0.5">
                                    {clipName(slug)}
                                    {given !== undefined && (
                                        <span className="flex items-center gap-1 text-sm font-normal">
                                            <Check aria-hidden="true" className="size-4" />
                                            {word(given)}
                                        </span>
                                    )}
                                </span>
                            </Tile>
                        );
                    })}
                </div>
                <div role="group" aria-label="Words" className="grid gap-3">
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
            <p aria-live="polite" className="text-center text-sm text-muted-foreground">
                {picks.clip !== null
                    ? `Now tap the word for ${clipName(picks.clip)}.`
                    : `${count} of ${exercise.clips.length} pairs matched`}
            </p>
            <CheckBar
                ready={done}
                locked={locked}
                waiting="Match every clip first"
                onCheck={() => onAnswer({ kind: "match", pairs: matchAnswer(picks) })}
                broken={broken}
                loading={waitNote(waitingFor, playing?.slug ?? null, clipName)}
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
        <div className="grid gap-4">
            <p>
                Copy the avatar: <strong className="font-heading text-2xl">{sign.word}</strong>
            </p>
            <ExerciseClip sign={sign} model={model} label={`The avatar signs “${sign.word}”`} />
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
                <div className="grid border-t pt-4">
                    <Button variant="ghost" size="lg" onClick={onSkip}>
                        Skip: I have no camera now
                    </Button>
                </div>
            )}
        </div>
    );
}
