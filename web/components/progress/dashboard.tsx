"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { COURSE_UNITS, SIGN_COUNT } from "@/lib/course-outline";
import type { LessonSign } from "@/lib/lesson/signs";
import { BADGES } from "@/lib/progress/badges";
import { DAILY_GOALS } from "@/lib/progress/goal";
import { createInitialState, type DailyGoal } from "@/lib/progress/state";
import { count, progressNumbers } from "@/lib/progress/summary";
import { xpOn } from "@/lib/progress/xp";
import { MorCircle } from "../mor";
import { useGoalRing, useProgress, useWeekRow } from "../progress-provider";
import { AlertDialog } from "../ui/alert-dialog";
import { Button, buttonVariants } from "../ui/button";
import { ProgressRing } from "../ui/progress-ring";
import { BadgeList } from "./badge-list";
import { BOX, TITLE } from "./card";
import styles from "./progress.module.css";
import { SignsToLookAtAgain } from "./review";
import { SignFans } from "./sign-fans";
import { useProgressFile } from "./use-progress-file";

function Today() {
    const { state, today, update } = useProgress();
    const { percent, reached } = useGoalRing();
    const goal = state.settings.dailyGoal;
    const pick = (dailyGoal: DailyGoal) =>
        update((old) => ({ ...old, settings: { ...old.settings, dailyGoal } }));
    return (
        <section className={`${BOX} flex items-start gap-5 md:items-center md:gap-8`}>
            <ProgressRing
                animated
                value={percent}
                max={100}
                label="Daily goal"
                className="w-23 md:w-37"
            />
            <div className="min-w-0 flex-1">
                <h2 className={TITLE}>Today</h2>
                <p className="mt-1">
                    {xpOn(state.xpByDay, today)} of {goal} XP{reached && ". Goal reached!"}
                </p>
                <div role="group" aria-labelledby="pick-goal" className="mt-2">
                    <p id="pick-goal" className="font-bold">
                        Pick your daily goal
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-2 lg:grid-cols-4">
                        {DAILY_GOALS.map((amount) => (
                            <Button
                                key={amount}
                                variant={amount === goal ? "chosen" : "outline"}
                                aria-pressed={amount === goal}
                                className="min-h-12 px-1"
                                onClick={() => pick(amount)}
                            >
                                {amount} XP
                            </Button>
                        ))}
                    </div>
                </div>
            </div>
        </section>
    );
}

function Week({ streak }: { streak: number }) {
    const week = useWeekRow();
    return (
        <section className={BOX}>
            <h2 className={TITLE}>{count(streak, "day")} in a row</h2>
            <ol
                aria-label="This week"
                className="my-5 grid grid-cols-7 gap-1.5 text-center text-sm"
            >
                {week.map(({ day, mark, xp, label }, i) => (
                    <li key={day} className={mark === "ring" ? "font-bold" : ""}>
                        <span
                            aria-hidden="true"
                            style={{ "--delay": `${200 + i * 60}ms` } as React.CSSProperties}
                            className={`mx-auto mb-2 grid aspect-square w-4/5 max-w-11 place-items-center rounded-full ${
                                xp > 0
                                    ? `bg-teal text-night ${styles.day}`
                                    : "border-2 border-dashed border-input"
                            } ${mark === "ring" ? "ring-2 ring-saffron ring-offset-2 md:ring-3 md:ring-offset-3 ring-offset-card" : ""}`}
                        >
                            {xp > 0 && <Check className="size-5" strokeWidth={2.6} />}
                        </span>
                        <span aria-hidden="true">
                            {mark === "ring" ? "Today" : label.slice(0, 3)}
                        </span>
                        <span className="sr-only">{label}</span>
                    </li>
                ))}
            </ol>
            <p>
                Do a lesson, a review or a practice on any day to keep your streak. If you miss a
                day, it starts again from 1. You never lose your XP or signs.
            </p>
        </section>
    );
}

type Props = {
    /** The signs of the course, for "Signs to look at again". */
    signs: readonly LessonSign[];
    /** The address of the avatar model, or null. */
    model: string | null;
};

/** Everything that the learner has done, from the progress on this device. */
export function ProgressDashboard({ signs, model }: Props) {
    const { ready, state, status, persistent, problem, today, reset } = useProgress();
    const [message, setMessage] = useState("");
    const copy = useProgressFile(setMessage);

    useEffect(() => {
        if (!message) return;
        const timer = setTimeout(() => setMessage(""), 6000);
        return () => clearTimeout(timer);
    }, [message]);

    // After "Delete progress", its button is gone. Move the focus to what is on the page now.
    const start = useRef<HTMLHeadingElement>(null);
    const erased = useRef(false);
    useEffect(() => {
        if (!erased.current) return;
        erased.current = false;
        start.current?.focus();
    }, [state]);

    // The numbers come after the first paint. Keep the footer down until then.
    if (!ready) return <div className="min-h-dvh" />;

    const numbers = progressNumbers(state, today);
    const learned = new Set(
        Object.keys(state.signs).filter((slug) => state.signs[slug].correct > 0),
    );
    const none = (...records: object[]) =>
        records.every((record) => Object.keys(record).length === 0);
    // A learner can have a badge before the first XP ("Every angle").
    const empty =
        status !== "unreadable" &&
        numbers.xp === 0 &&
        none(state.signs, state.badges, state.practice);
    // The device can also hold the signs that the learner watched, or a daily goal. They can
    // always delete that. So compare everything with a new state.
    const nothingSaved = empty && JSON.stringify(state) === JSON.stringify(createInitialState());
    const erase = () => {
        window.scrollTo(0, 0);
        erased.current = true;
        setMessage(
            reset()
                ? "Your progress is deleted."
                : "The browser did not delete your progress. Clear the data of this site in your browser settings.",
        );
    };

    return (
        <>
            {status === "unreadable" ? (
                <section role="alert" className="mt-6 rounded-xl bg-nomatch-soft p-5 md:p-7">
                    <h2 className={TITLE}>We cannot read your saved progress</h2>
                    <p className="mt-3">{problem}</p>
                    <p className="mt-2 max-w-[65ch]">
                        It is still on this device. Until you choose, Sanket saves nothing new. Save
                        the text that we cannot read first. Then load a copy or start again. Both
                        replace that text.
                    </p>
                    <div className="mt-5 flex flex-wrap gap-3">
                        <Button size="lg" onClick={copy.saveRaw}>
                            Save the text
                        </Button>
                        <Button size="lg" variant="outline" onClick={copy.load}>
                            Load a copy
                        </Button>
                        <AlertDialog
                            trigger="Start again"
                            title="Start again from zero?"
                            description={
                                <p>
                                    This deletes the progress that we cannot read. You cannot get it
                                    back.
                                </p>
                            }
                            confirm="Yes, start again"
                            onConfirm={erase}
                        />
                    </div>
                </section>
            ) : (
                !persistent && (
                    <section role="alert" className="mt-6 rounded-xl bg-nomatch-soft p-5 md:p-7">
                        <h2 className={TITLE}>Your progress is not saved</h2>
                        <p className="mt-3 max-w-[65ch]">
                            {status === "unavailable"
                                ? "The browser did not let Sanket read or save your progress. "
                                : "The browser did not let Sanket save your progress. "}
                            What you do now is lost when you close this page. Save a copy to keep
                            it.
                        </p>
                        <Button size="lg" className="mt-5" onClick={copy.save}>
                            Save a copy
                        </Button>
                    </section>
                )
            )}

            {empty && (
                <section className="mt-6 grid items-center gap-5 rounded-xl bg-panel-teal p-6 text-panel-ink [--focus:var(--panel-ink)] md:grid-cols-[12rem_1fr] md:gap-9 md:px-9 md:py-7">
                    <MorCircle mood="hello" animated className="w-32 md:w-full" />
                    <div>
                        <h2 ref={start} tabIndex={-1} className={TITLE}>
                            Your progress starts here
                        </h2>
                        <p className="mt-2 mb-5 text-xl">
                            Learn a sign, and it shows on this page.
                        </p>
                        <div className="flex flex-wrap gap-3">
                            <Link
                                href={`/learn/${COURSE_UNITS[0].lessons[0].id}`}
                                className={buttonVariants({ variant: "panel", size: "lg" })}
                            >
                                Start your first lesson
                            </Link>
                            <Button variant="outline-panel" size="lg" onClick={copy.load}>
                                Load progress from a file
                            </Button>
                        </div>
                    </div>
                </section>
            )}

            {!empty && (
                <>
                    <div className="mt-6 grid gap-5 lg:grid-cols-[1.15fr_1fr]">
                        <Today />
                        <Week streak={numbers.streak} />
                    </div>

                    {/* Unreadable progress cannot be saved. */}
                    {status !== "unreadable" && (
                        <div className="mt-5">
                            <SignsToLookAtAgain signs={signs} model={model} />
                        </div>
                    )}

                    <section className="mt-10 md:mt-14">
                        <h2 className={TITLE}>
                            {numbers.signs} of {count(SIGN_COUNT, "sign")}
                        </h2>
                        <SignFans learned={learned} />
                    </section>

                    <section className="mt-10 md:mt-14">
                        <h2 className={TITLE}>Badges</h2>
                        <p className="mt-1 text-muted-foreground">
                            {numbers.badges} of {BADGES.length} earned. {numbers.xp} XP in total.
                        </p>
                        <BadgeList state={state} today={today} />
                    </section>
                </>
            )}
            {!nothingSaved && (
                <section className="mt-10 flex flex-wrap items-center justify-between gap-6 border-t pt-8 md:mt-14">
                    <div>
                        <h2 className={TITLE}>Your data</h2>
                        <p className="mt-1">
                            There is no account. Your progress is only on this device.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-3">
                        <Button variant="outline" size="lg" onClick={copy.save}>
                            Save a copy
                        </Button>
                        <Button variant="outline" size="lg" onClick={copy.load}>
                            Load a copy
                        </Button>
                        <AlertDialog
                            trigger="Delete progress"
                            title="Delete all your progress?"
                            description={
                                <>
                                    {empty ? (
                                        <p>
                                            This deletes everything that Sanket saved on this
                                            device, such as the signs that you watched and your
                                            daily goal. You cannot get it back.
                                        </p>
                                    ) : (
                                        <p>
                                            This deletes your {numbers.xp} XP, your {numbers.streak}
                                            -day streak, {count(numbers.signs, "sign")} and{" "}
                                            {count(numbers.badges, "badge")} from this device. You
                                            cannot get it back.
                                        </p>
                                    )}
                                    <p>Want to keep a copy? Save it first.</p>
                                </>
                            }
                            confirm="Yes, delete everything"
                            onConfirm={erase}
                        >
                            <Button variant="outline" size="lg" onClick={copy.save}>
                                Save a copy first
                            </Button>
                        </AlertDialog>
                    </div>
                </section>
            )}
            {copy.parts}
            <div
                role="status"
                className="pointer-events-none fixed inset-x-4 bottom-24 z-40 flex justify-center md:bottom-9"
            >
                {message && (
                    <p
                        key={message}
                        className="animate-in rounded-lg bg-foreground px-5 py-3.5 text-background duration-240 fade-in slide-in-from-bottom-4"
                    >
                        {message}
                    </p>
                )}
            </div>
        </>
    );
}
