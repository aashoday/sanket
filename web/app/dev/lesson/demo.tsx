"use client";

import { useState } from "react";
import { FeedbackCard } from "@/components/lesson/feedback-card";
import { LessonComplete } from "@/components/lesson/lesson-complete";
import { Button } from "@/components/ui/button";
import { ThemeSwitch } from "@/components/ui/theme-switch";
import { SoundSwitch } from "@/components/sound-switch";
import { offeredInPractice } from "@/lib/content/rules";
import type { Lesson, Sign } from "@/lib/content/schema";
import { COURSE_UNITS } from "@/lib/course-outline";
import { learnSummary } from "@/lib/learn-summary";
import { feedbackText } from "@/lib/lesson/feedback";
import { finishLesson, type LessonEarned } from "@/lib/lesson/finish";
import { planLesson, type Exercise } from "@/lib/lesson/plan";
import { seededRandom } from "@/lib/lesson/random";
import {
    currentExercise,
    lessonResult,
    startLesson,
    stepLesson,
    type Answer,
    type LessonEvent,
} from "@/lib/lesson/run";
import { localDay } from "@/lib/progress/day";
import { createInitialState } from "@/lib/progress/state";

const LESSONS = COURSE_UNITS.flatMap((unit) => unit.lessons.map((lesson) => ({ lesson, unit })));

function answerFor(exercise: Exercise, right: boolean): Answer {
    if (exercise.kind === "match") {
        const [a, b, c] = exercise.signs;
        return {
            kind: "match",
            pairs: [
                [a, right ? a : b],
                [b, right ? b : a],
                [c, c],
            ],
        };
    }
    if (exercise.kind === "sign-it") {
        return { kind: "sign-it", outcome: right ? "looks_like" : "does_not_look_like" };
    }
    const wrong = exercise.options.find((option) => option !== exercise.sign)!;
    return { kind: "choice", choice: right ? exercise.sign : wrong };
}

export function LessonDemo({ lessons, signs }: { lessons: Lesson[]; signs: Sign[] }) {
    const start = (at: number) => {
        const lesson = lessons.find(({ id }) => id === LESSONS[at].lesson.id)!;
        return startLesson(planLesson(lesson, signs, seededRandom(at + 1)));
    };
    const [at, setAt] = useState(0);
    const [run, setRun] = useState(() => start(0));
    const [progress, setProgress] = useState(createInitialState);
    const [earned, setEarned] = useState<LessonEarned | null>(null);
    const today = localDay(new Date());
    const { lesson, unit } = LESSONS[at];
    const word = (slug: string) => signs.find((sign) => sign.slug === slug)?.word ?? slug;

    function step(...events: LessonEvent[]) {
        const next = events.reduce(stepLesson, run);
        setRun(next);
        const result = lessonResult(next);
        if (!result || earned) return;
        const done = finishLesson(progress, result, today);
        setProgress(done.state);
        setEarned(done.earned);
    }
    function finish() {
        let next = run;
        const events: LessonEvent[] = [];
        for (let e = currentExercise(next); e; e = currentExercise(next)) {
            for (const event of [
                { type: "answer", answer: answerFor(e, true) },
                { type: "continue" },
            ] as const) {
                events.push(event);
                next = stepLesson(next, event);
            }
        }
        step(...events);
    }
    function open(next: number) {
        setAt(next);
        setRun(start(next));
        setEarned(null);
    }

    const exercise = currentExercise(run);
    const text = feedbackText(run, word, learnSummary(COURSE_UNITS, progress).learned);
    return (
        <main className="mx-auto w-full max-w-280 flex-1 p-4 md:p-8">
            {earned ? (
                <LessonComplete
                    units={COURSE_UNITS}
                    lesson={lesson}
                    state={progress}
                    earned={earned}
                    today={today}
                    missed={lessonResult(run)?.missed ?? []}
                    canPractise={lesson.signs.some(({ slug }) =>
                        signs.some((sign) => sign.slug === slug && offeredInPractice(sign)),
                    )}
                />
            ) : (
                <h1 className="mb-4 text-3xl font-bold">{lesson.title}</h1>
            )}
            <div className="mt-6 grid max-w-120 gap-4">
                {exercise && !text && (
                    <>
                        <p>
                            Question {run.position + 1} of {run.queue.length}: {exercise.kind},{" "}
                            {exercise.kind === "match"
                                ? exercise.signs.map(word).join(", ")
                                : word(exercise.sign)}
                        </p>
                        <div className="flex flex-wrap gap-2">
                            <Button
                                onClick={() =>
                                    step({ type: "answer", answer: answerFor(exercise, true) })
                                }
                            >
                                Right
                            </Button>
                            <Button
                                onClick={() =>
                                    step({ type: "answer", answer: answerFor(exercise, false) })
                                }
                            >
                                Wrong
                            </Button>
                            {exercise.kind === "sign-it" && (
                                <>
                                    <Button
                                        onClick={() =>
                                            step({
                                                type: "answer",
                                                answer: { kind: "sign-it", outcome: "not_sure" },
                                            })
                                        }
                                    >
                                        Not sure
                                    </Button>
                                    <Button onClick={() => step({ type: "skip" })}>Skip</Button>
                                </>
                            )}
                            <Button variant="outline" onClick={finish}>
                                Finish the lesson
                            </Button>
                        </div>
                    </>
                )}
                {text && (
                    <FeedbackCard
                        key={run.position}
                        text={text}
                        colour={unit.colour}
                        onContinue={() => step({ type: "continue" })}
                        onWatchAgain={() => {}}
                    />
                )}
                <div className="flex flex-wrap gap-2 border-t pt-4">
                    <Button variant="outline" onClick={() => open(at)}>
                        Same lesson again
                    </Button>
                    <Button variant="outline" onClick={() => open((at + 1) % LESSONS.length)}>
                        Test the next lesson
                    </Button>
                    <span className="flex items-center gap-2">
                        Sound <SoundSwitch />
                    </span>
                    <ThemeSwitch />
                </div>
            </div>
        </main>
    );
}
