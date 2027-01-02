"use client";

import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SignerId } from "@/lib/avatar/address";
import { joinedBy, signerFor } from "@/lib/avatar/cast";
import { reviewChip } from "@/lib/content/rules";
import type { Lesson, Sign } from "@/lib/content/schema";
import type { OutlineLesson, OutlineUnit } from "@/lib/course-outline";
import { feedbackText } from "@/lib/lesson/feedback";
import { finishLesson, type LessonEarned } from "@/lib/lesson/finish";
import { planLesson } from "@/lib/lesson/plan";
import type { Random } from "@/lib/lesson/random";
import {
    currentExercise,
    lessonResult,
    startLesson,
    stepLesson,
    type Answer,
    type LessonEvent,
    type LessonState,
} from "@/lib/lesson/run";
import { exerciseHeading, lessonStep, signToWatch } from "@/lib/lesson/screen";
import { localDay } from "@/lib/progress/day";
import type { ProgressState } from "@/lib/progress/state";
import { useProgress } from "../progress-provider";
import { SettingsButton } from "../settings-button";
import { SoundButton } from "../sound-switch";
import { StateScreen } from "../state-screen";
import { AlertDialog } from "../ui/alert-dialog";
import { Button } from "../ui/button";
import { ReviewChip } from "../ui/review-chip";
import { ExerciseClip, LessonSigner, type LessonSign } from "./exercise-parts";
import { MatchScreen, SignItScreen, WhichClipScreen, WhichSignScreen } from "./exercises";
import { FeedbackCard } from "./feedback-card";
import { LessonComplete } from "./lesson-complete";
import type { Hello } from "./new-signer";
import { useLeaveGuard } from "./use-leave-guard";

export type LessonRunnerProps = {
    units: readonly OutlineUnit[];
    lesson: Lesson;
    /** Every sign of the lesson, as the content has it. */
    signs: readonly Sign[];
    /** The clip address of each sign that has one. */
    clips: Readonly<Record<string, string>>;
    /** The address of the avatar model, or null. */
    model: string | null;
    /** The avatar models of the other signers. Without the one of a signer, Noor signs. */
    models?: Readonly<Partial<Record<SignerId, string>>>;
    /** The clip of "Hello", for a signer who joins. Null if it has none. */
    hello?: Hello | null;
    /** False if the files of the sign checker are not on this site. */
    checkerReady: boolean;
    /** Tests pass their own. The default is `Math.random`. */
    random?: Random;
    /** The local day. Tests pass their own. */
    now?: () => Date;
};

const known = (state: ProgressState) =>
    new Set(Object.keys(state.signs).filter((slug) => state.signs[slug].correct > 0));

type Finished = {
    state: ProgressState;
    earned: LessonEarned;
    /** The signer who joins with this lesson. */
    joined: SignerId | null;
};

/** A lesson from its first exercise to "Lesson complete". */
export function LessonRunner(props: LessonRunnerProps) {
    const { ready } = useProgress();
    // The plan is random, so the server cannot make it. It starts when the progress is loaded.
    if (!ready) {
        return (
            <div data-full-screen>
                <StateScreen mood="think" title={props.lesson.title} actions={null}>
                    <p role="status">Getting the lesson ready…</p>
                </StateScreen>
            </div>
        );
    }
    return <SignedRun {...props} />;
}

/** The lesson with its signer: the same one to the end, also after the lesson is saved. */
function SignedRun(props: LessonRunnerProps) {
    const { state } = useProgress();
    const [next] = useState(() =>
        signerFor(
            state,
            props.lesson.id,
            props.units.flatMap(({ lessons }) => lessons.map(({ id }) => id)),
        ),
    );
    const model = props.models?.[next];
    return (
        <LessonSigner value={model ? next : "noor"}>
            <Run {...props} model={model ?? props.model} />
        </LessonSigner>
    );
}

function Run({
    units,
    lesson,
    signs,
    clips,
    model,
    models = {},
    hello = null,
    checkerReady,
    random = Math.random,
    now = () => new Date(),
}: LessonRunnerProps) {
    const progress = useProgress();
    const [state, setState] = useState<LessonState>(() =>
        startLesson(planLesson(lesson, signs, random)),
    );
    /** The signs that the learner knew before this lesson. */
    const [before] = useState(() => known(progress.state));
    const [finished, setFinished] = useState<Finished | null>(null);
    const [watch, setWatch] = useState(0);

    const bySlug = useMemo(
        () =>
            new Map<string, LessonSign>(
                signs.map(({ slug, word, steps, includeClass }) => [
                    slug,
                    { slug, word, steps, includeClass, clip: clips[slug] ?? null },
                ]),
            ),
        [signs, clips],
    );
    const word = useCallback((slug: string) => bySlug.get(slug)?.word ?? slug, [bySlug]);
    const outline: OutlineLesson = useMemo(
        () => ({
            id: lesson.id,
            title: lesson.title,
            signs: lesson.signs.map((slug) => ({ slug, word: word(slug) })),
            ready: true,
        }),
        [lesson, word],
    );
    const { update } = progress;

    // After Continue or Skip, the next exercise replaces the focused button. Move the focus to its
    // heading, so a screen reader reads the new question. The first exercise keeps the page focus.
    const heading = useRef<HTMLHeadingElement>(null);
    const shown = useRef(state.position);
    useEffect(() => {
        if (shown.current === state.position) return;
        shown.current = state.position;
        heading.current?.focus();
    }, [state.position]);

    const send = useCallback(
        (event: LessonEvent) => {
            setWatch(0);
            setState((old) => stepLesson(old, event));
        },
        [setState],
    );
    const onAnswer = useCallback((answer: Answer) => send({ type: "answer", answer }), [send]);

    /** Continue and skip can end the lesson. Then the progress is saved, once. */
    const move = (event: LessonEvent) => {
        const next = stepLesson(state, event);
        setWatch(0);
        setState(next);
        const result = lessonResult(next);
        if (result === null) return;
        let done: Finished | null = null;
        update((old) => {
            const next = finishLesson(old, result, localDay(now()));
            done = { ...next, joined: joinedBy(old, next.state) };
            return next.state;
        });
        setFinished(done);
    };

    const exercise = currentExercise(state);
    /** The answers are saved only at the end, so leaving now would lose them. */
    const unsaved = !finished && (state.position > 0 || state.phase.name === "feedback");
    const router = useRouter();
    const guard = useLeaveGuard(unsaved, () => router.replace("/learn"));

    if (finished) {
        const result = lessonResult(state)!;
        const { joined } = finished;
        const joinedModel = joined && models[joined];
        return (
            <LessonComplete
                units={units}
                lesson={outline}
                state={finished.state}
                earned={finished.earned}
                today={localDay(now())}
                missed={result.missed}
                joined={joinedModel ? { signer: joined, model: joinedModel, hello } : null}
                canPractise={
                    checkerReady &&
                    signs.some((sign) => sign.includeClass !== null && sign.practice)
                }
            />
        );
    }

    if (exercise === null) return null;
    const { number, total } = lessonStep(state);
    const locked = state.phase.name === "feedback";
    const feedback = feedbackText(state, word, before);
    const colour =
        units.find((unit) => unit.lessons.some(({ id }) => id === lesson.id))?.colour ?? "yellow";
    const common = { signs: bySlug, model, locked, onAnswer, onSkip: () => move({ type: "skip" }) };
    const key = `exercise-${state.position}`;
    const watched =
        state.phase.name === "feedback" ? signToWatch(exercise, state.phase.missed) : null;
    const watchSign = watched === null ? undefined : bySlug.get(watched);

    return (
        // globals.css hides the header, the tabs and the footer while this is on the page.
        <div
            data-full-screen
            className="mx-auto -my-2 flex min-h-[calc(100dvh-1rem)] max-w-2xl flex-col gap-2 md:-my-4 md:min-h-[min(calc(100dvh-2rem),60rem)] tall:gap-4"
        >
            <div className="flex items-center gap-2">
                <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Leave the lesson"
                    className="-ml-2 rounded-full text-foreground"
                    onClick={guard.close}
                >
                    <X aria-hidden="true" />
                </Button>
                <AlertDialog
                    open={guard.asking}
                    onOpenChange={guard.setAsking}
                    title="Leave the lesson?"
                    description={
                        <p>
                            Sanket saves your progress at the end of a lesson. If you leave now, you
                            lose the answers of this lesson.
                        </p>
                    }
                    confirm="Leave the lesson"
                    onConfirm={guard.leave}
                    cancel="Stay here"
                />
                <div
                    aria-hidden="true"
                    className="h-3 flex-1 overflow-hidden rounded-full bg-muted"
                >
                    <div
                        className="h-full rounded-full bg-primary motion-safe:transition-[width]"
                        style={{ width: `${((number - (locked ? 0 : 1)) / total) * 100}%` }}
                    />
                </div>
                <p className="shrink-0 font-bold">
                    <span className="sr-only">Exercise </span>
                    {number} of {total}
                </p>
                {/* The ones in the header are hidden. */}
                <div className="-mr-2 flex">
                    <SoundButton />
                    <SettingsButton inLesson />
                </div>
            </div>
            {/* As on the course map: the lesson is reviewed when a signer approved every sign. */}
            <div>
                <ReviewChip reviewed={signs.every((sign) => reviewChip(sign).reviewed)} />
            </div>
            <h1
                ref={heading}
                tabIndex={-1}
                className="text-2xl leading-tight font-extrabold outline-none! sm:text-3xl"
            >
                {exerciseHeading(exercise, word)}
            </h1>
            {watch > 0 && watchSign ? (
                // In the place of the answers, so that the avatar is on the screen.
                <section
                    aria-label={`The sign for “${watchSign.word}”`}
                    className="flex flex-1 flex-col"
                >
                    <ExerciseClip
                        key={watch}
                        sign={watchSign}
                        model={model}
                        label={`The avatar signs “${watchSign.word}”`}
                    />
                </section>
            ) : exercise.kind === "which-sign" ? (
                <WhichSignScreen key={key} exercise={exercise} {...common} />
            ) : exercise.kind === "which-clip" ? (
                <WhichClipScreen key={key} exercise={exercise} {...common} />
            ) : exercise.kind === "match" ? (
                <MatchScreen key={key} exercise={exercise} {...common} />
            ) : (
                <SignItScreen
                    key={key}
                    exercise={exercise}
                    {...common}
                    checkerReady={checkerReady}
                />
            )}
            {feedback && (
                // At the bottom of the screen, so that "Continue" is there without scrolling. With
                // little height (a zoomed page, a phone on its side), it stays under the answers.
                <div className="[@media(min-height:36rem)]:sticky [@media(min-height:36rem)]:bottom-2">
                    <FeedbackCard
                        key={`feedback-${state.position}`}
                        text={feedback}
                        colour={colour}
                        onContinue={() => move({ type: "continue" })}
                        onWatchAgain={
                            watchSign?.clip && model ? () => setWatch((n) => n + 1) : undefined
                        }
                    />
                </div>
            )}
        </div>
    );
}
