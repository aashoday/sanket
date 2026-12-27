"use client";

import { cn } from "cn";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { SIGNERS } from "@/lib/avatar/address";
import type { OutlineLesson, OutlineUnit } from "@/lib/course-outline";
import { learnSummary } from "@/lib/learn-summary";
import { lessonAfter, type LessonEarned } from "@/lib/lesson/finish";
import { listWords } from "@/lib/lesson/feedback";
import { goalRing } from "@/lib/progress/goal";
import type { ProgressState } from "@/lib/progress/state";
import { streakLength } from "@/lib/progress/streak";
import { count } from "@/lib/progress/summary";
import { xpOn } from "@/lib/progress/xp";
import { playCue } from "@/lib/sound";
import { Feather } from "../feather";
import { Medal } from "../progress/badge-list";
import { TailHero } from "../tail-hero";
import { buttonVariants } from "../ui/button";
import { ProgressRing, useCount } from "../ui/progress-ring";
import styles from "./lesson.module.css";
import { NewSigner, type NewSignerProps } from "./new-signer";

const NUMBERS = ["No", "One", "Two", "Three", "Four", "Five", "Six"];

function newText(newWords: string[], lit: number, total: number): string {
    const amount = newWords.length;
    if (amount === 0)
        return `You practised signs that you know. ${lit} of ${total} feathers are lit.`;
    const feathers = `${NUMBERS[amount] ?? amount} new ${amount === 1 ? "feather" : "feathers"}`;
    return `${feathers}: ${listWords(newWords)}. That makes ${lit} of ${total}.`;
}

/** It counts up. A screen reader gets only the last number. */
function Xp({ value }: { value: number }) {
    const shown = useCount(value, true);
    return (
        <>
            <span aria-hidden="true">+{shown}</span>
            <span className="sr-only">+{value}</span>
        </>
    );
}

type Props = {
    units: readonly OutlineUnit[];
    lesson: OutlineLesson;
    /** The progress after `finishLesson`, and what that gave. All numbers here come from them. */
    state: ProgressState;
    earned: LessonEarned;
    /** The local day. */
    today: string;
    /** The signs that the learner missed. They come up for review soon. */
    missed: readonly string[];
    /** False if the camera can check no sign of this lesson. */
    canPractise: boolean;
    /** The signer who joins with this lesson, if there is one. */
    joined?: Omit<NewSignerProps, "hasNext"> | null;
};

/** The end of a lesson: the new feathers light, and the learner sees what they earned. */
export function LessonComplete({
    units,
    lesson,
    state,
    earned,
    today,
    missed,
    canPractise,
    joined = null,
}: Props) {
    const title = useRef<HTMLHeadingElement>(null);
    // The address did not change, so nothing else moves the focus to this screen.
    useEffect(() => {
        // The last answer can be far down the page. The new feathers are at the top.
        window.scrollTo(0, 0);
        title.current?.focus({ preventScroll: true });
        playCue("lesson-complete");
    }, []);

    const { learned, lit, total } = learnSummary(units, state);
    const next = lessonAfter(units, state, lesson.id);
    const xpToday = xpOn(state.xpByDay, today);
    const goal = goalRing(xpToday, state.settings.dailyGoal);
    const days = streakLength(state.xpByDay, today);
    const colour =
        units.find((unit) => unit.lessons.some(({ id }) => id === lesson.id))?.colour ?? "yellow";
    const isNew = new Set(earned.newSigns);
    const newWords = lesson.signs.filter(({ slug }) => isNew.has(slug)).map(({ word }) => word);
    const big = "block font-heading text-[2.375rem] leading-none font-extrabold";

    return (
        <>
            <TailHero units={units} learned={learned} fresh={earned.newSigns}>
                <div className="lg:max-w-[min(26rem,34vw)]">
                    <h1
                        ref={title}
                        tabIndex={-1}
                        className="text-[clamp(2.75rem,5vw,3.75rem)] leading-[0.92] font-extrabold tracking-tight outline-none! lg:whitespace-nowrap"
                    >
                        Lesson complete
                    </h1>
                    <p className="mt-5 text-xl">{newText(newWords, lit, total)}</p>
                    <ul className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-4">
                        <li>
                            <strong className={big}>
                                <Xp value={earned.xp} />
                            </strong>{" "}
                            XP
                        </li>
                        <li>
                            <strong className={big}>{days}</strong> {days === 1 ? "day" : "days"} in
                            a row
                        </li>
                        {/* The ring takes its light colours from the dark theme. */}
                        <li className="dark flex items-center gap-3">
                            <ProgressRing
                                animated
                                value={goal.percent}
                                max={100}
                                label="Daily goal"
                                className="w-19 [--rail:#2a40a0]"
                            />
                            <span className="text-white">
                                {goal.reached ? "Goal reached!" : "Daily goal"}
                                <br />
                                {xpToday} of {state.settings.dailyGoal} XP
                            </span>
                        </li>
                    </ul>
                    {earned.badges.length > 0 && (
                        <ul className="mt-6 grid gap-3">
                            {earned.badges.map(({ id, name }) => (
                                <li key={id} className="flex items-center gap-4 text-lg font-bold">
                                    <div className={cn("shrink-0", styles.stamp)}>
                                        <Medal id={id} earned />
                                    </div>
                                    New badge: {name}
                                </li>
                            ))}
                        </ul>
                    )}
                    {/* On a phone, the card of the new signer is under the button. */}
                    {joined && (
                        <p className="mt-6 text-lg font-bold">
                            New signer: {SIGNERS[joined.signer].name}
                        </p>
                    )}
                    <div className="mt-7 flex flex-wrap gap-3">
                        <Link
                            href={next ? `/learn/${next.id}` : "/learn"}
                            className={buttonVariants({ variant: "sun", size: "lg" })}
                        >
                            {next ? "Next lesson" : "See all lessons"}
                        </Link>
                        {canPractise && (
                            <Link
                                href={`/practice?lesson=${lesson.id}`}
                                className={buttonVariants({ variant: "clear", size: "lg" })}
                            >
                                Practise these signs
                            </Link>
                        )}
                    </div>
                </div>
            </TailHero>

            {joined && <NewSigner {...joined} hasNext={next !== null} />}

            <section aria-labelledby="lesson-signs" className="mt-8 lg:mt-10">
                <h2 id="lesson-signs" className="text-3xl leading-tight font-extrabold">
                    {count(lesson.signs.length, "sign")} in {lesson.title}
                </h2>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {lesson.signs.map(({ slug, word }) => (
                        <li
                            key={slug}
                            className="flex items-center gap-4 rounded-xl bg-muted px-4 py-3"
                        >
                            <svg
                                viewBox="-60 -78 120 312"
                                aria-hidden="true"
                                className="w-6 shrink-0"
                            >
                                <Feather colour={learned.has(slug) ? colour : "off"} />
                            </svg>
                            <span>
                                <strong className="block font-heading text-2xl leading-tight font-extrabold">
                                    {word}
                                </strong>{" "}
                                <span className="text-muted-foreground">
                                    {!learned.has(slug)
                                        ? "Not learned yet"
                                        : missed.includes(slug)
                                          ? "Look at this one again soon"
                                          : isNew.has(slug)
                                            ? "New"
                                            : "You know this one"}
                                </span>
                            </span>
                        </li>
                    ))}
                </ul>
            </section>
        </>
    );
}
