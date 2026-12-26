"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import type { CourseSource } from "@/lib/content/client";
import type { OutlineLesson, OutlineUnit } from "@/lib/course-outline";
import { isDone, knownIn, learnSummary } from "@/lib/learn-summary";
import { count } from "@/lib/progress/summary";
import { xpOn } from "@/lib/progress/xp";
import { MiniFan } from "../mini-fan";
import { useGoalRing, useProgress, useStreak } from "../progress-provider";
import { TailHero } from "../tail-hero";
import { buttonVariants } from "../ui/button";
import { ProgressRing } from "../ui/progress-ring";
import { ReviewChip } from "../ui/review-chip";
import styles from "./course-map.module.css";

function Today() {
    const { state, today } = useProgress();
    const { percent, reached } = useGoalRing();
    return (
        <section className="flex items-center gap-5 rounded-xl border bg-card p-5 lg:sticky lg:top-24">
            <ProgressRing animated value={percent} max={100} label="Daily goal" className="w-24" />
            <div>
                <h2 className="text-2xl leading-tight font-extrabold">Today</h2>
                <p>
                    {xpOn(state.xpByDay, today)} of {state.settings.dailyGoal} XP
                    {reached && ". Goal reached!"}
                </p>
                <p>{count(useStreak(), "day")} in a row</p>
            </div>
        </section>
    );
}

type LessonProps = {
    lesson: OutlineLesson;
    colour: OutlineUnit["colour"];
    learned: ReadonlySet<string>;
    done: boolean;
    /** The lesson that we suggest now. */
    next: boolean;
    /** Leave it out to show no review label on the lesson. */
    reviewed?: boolean;
};

function LessonLink({ lesson, colour, learned, done, next, reviewed }: LessonProps) {
    const { id, title, signs } = lesson;
    const known = knownIn(learned, lesson);
    const progress = known > 0 ? `${known} of ${count(signs.length, "sign")}` : null;
    return (
        <Link
            href={`/learn/${id}`}
            className={`grid grid-cols-[5.25rem_1fr] items-center gap-x-4 gap-y-1 rounded-xl border-2 border-transparent bg-muted p-3.5 transition-colors hover:border-input sm:grid-cols-[8rem_1fr_auto] sm:gap-x-5 sm:pr-5 ${styles.lesson}`}
        >
            <span className="row-span-2 sm:row-span-1">
                <MiniFan
                    colour={colour}
                    lit={signs.map(({ slug }) => learned.has(slug))}
                    className={styles.feather}
                />
            </span>
            <span>
                <strong className="block font-heading text-2xl leading-tight font-extrabold">
                    {title}
                </strong>{" "}
                <span className="block text-muted-foreground">
                    {signs.map(({ word }) => word).join(", ")}
                </span>{" "}
                {reviewed !== undefined && (
                    <span className="mt-2 block">
                        <ReviewChip reviewed={reviewed} />
                    </span>
                )}
            </span>{" "}
            <span className="col-start-2 font-bold whitespace-nowrap sm:col-start-3">
                {done ? (
                    <span className="flex items-center gap-1.5">
                        <Check aria-hidden="true" className="size-5 text-match" strokeWidth={2.6} />
                        Done
                    </span>
                ) : next ? (
                    <span className="inline-block rounded-full bg-saffron px-3.5 py-1 text-night">
                        {progress ?? "Start here"}
                    </span>
                ) : (
                    (progress ?? count(signs.length, "sign"))
                )}
            </span>
        </Link>
    );
}

type Props = {
    units: OutlineUnit[];
    /** The ids of the lessons in which a signer approved every sign. */
    reviewed: string[];
    source: CourseSource;
};

/** Learn: Mor's tail with a feather for each sign, and every lesson. */
export function CourseMap({ units, reviewed, source }: Props) {
    const { ready, state } = useProgress();
    const { learned, lit, total, next, line, action } = learnSummary(units, state);
    // The progress comes after the first paint. Keep its place until then, but show no numbers.
    const wait = ready ? "" : "invisible";
    return (
        <>
            <TailHero units={units} learned={learned}>
                <h1
                    tabIndex={-1}
                    className="max-w-[7em] text-[clamp(2.75rem,5vw,4.25rem)] leading-[0.92] font-extrabold tracking-tight text-balance"
                >
                    <span className={wait}>{lit}</span> of {total} feathers lit
                </h1>
                <div className={wait}>
                    <p className="mt-5 max-w-[34ch] text-xl lg:max-w-[min(30ch,25vw)]">{line}</p>
                    <Link
                        href={action.href}
                        className={buttonVariants({
                            variant: "sun",
                            size: "lg",
                            className: "mt-7",
                        })}
                    >
                        {action.label}
                    </Link>
                </div>
            </TailHero>

            <div className="mt-8 grid gap-10 lg:mt-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14">
                <div>
                    <p className="text-muted-foreground">
                        You can open any lesson. We suggest this order.
                    </p>
                    {units.map(({ id, title, colour, lessons }) => (
                        <section key={id} aria-labelledby={`unit-${id}`} className="mt-8">
                            <h2
                                id={`unit-${id}`}
                                className="text-3xl leading-tight font-extrabold md:text-4xl"
                            >
                                {title}
                            </h2>
                            <ul className="mt-3 grid gap-3">
                                {lessons.map((lesson) => (
                                    <li key={lesson.id}>
                                        <LessonLink
                                            lesson={lesson}
                                            colour={colour}
                                            learned={learned}
                                            done={isDone(state, lesson)}
                                            next={ready && lesson.id === next?.id}
                                            reviewed={
                                                reviewed.length > 0
                                                    ? reviewed.includes(lesson.id)
                                                    : undefined
                                            }
                                        />
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ))}
                    {/* The same label on every lesson says nothing, so say it once. */}
                    {reviewed.length === 0 && (
                        <p className="mt-8 flex flex-wrap items-center gap-3 text-muted-foreground">
                            <ReviewChip reviewed={false} />
                            This is true for every sign until a signer approves it.
                        </p>
                    )}
                    {source === "bundled" && (
                        <p className="mt-4 text-muted-foreground">
                            These lessons came with the site. Newer changes can be missing.
                        </p>
                    )}
                </div>
                <aside className={wait} aria-label="Today">
                    <Today />
                </aside>
            </div>
        </>
    );
}
