"use client";

import { Check, Lock } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { CourseSource } from "@/lib/content/client";
import type { OutlineLesson, OutlineUnit } from "@/lib/course-outline";
import { isDone, knownIn, learnSummary } from "@/lib/learn-summary";
import { lessonCard } from "@/lib/lesson/cards";
import { count } from "@/lib/progress/summary";
import { xpOn } from "@/lib/progress/xp";
import { MiniFan } from "../mini-fan";
import { MorTail } from "../mor-tail";
import { useGoalRing, useProgress, useStreak } from "../progress-provider";
import { WIDE } from "../tail-hero";
import { buttonVariants } from "../ui/button";
import { ProgressRing } from "../ui/progress-ring";
import { ReviewChip } from "../ui/review-chip";

function Today() {
    const { state, today } = useProgress();
    const { percent, reached } = useGoalRing();
    return (
        <section className="flex items-center gap-5 rounded-xl border bg-card p-5">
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

function LessonCard({ lesson, colour, learned, done, next, reviewed }: LessonProps) {
    const { id, title, signs, ready } = lesson;
    const { goal, picture } = lessonCard(lesson);
    const known = knownIn(learned, lesson);
    const amount = known > 0 ? `${known} of ${count(signs.length, "sign")}` : null;
    return (
        // The link of the heading covers the card.
        <li className="group relative flex flex-col">
            {!ready ? (
                <div className="grid h-24 place-items-center rounded-xl bg-muted text-muted-foreground">
                    <Lock aria-hidden="true" className="size-8" />
                </div>
            ) : picture ? (
                <Image
                    src={`/signers/${picture.file}.webp`}
                    alt={picture.alt}
                    width={640}
                    height={480}
                    unoptimized
                    // The first lessons are on the first screen.
                    loading="eager"
                    className="aspect-4/3 w-full rounded-xl object-cover object-top"
                />
            ) : (
                <div className="grid aspect-4/3 place-items-center rounded-xl bg-muted p-6">
                    <MiniFan colour={colour} lit={signs.map(({ slug }) => learned.has(slug))} />
                </div>
            )}
            <h2 className="mt-3 text-xl leading-tight font-extrabold sm:text-2xl">
                {ready ? (
                    <Link
                        href={`/learn/${id}`}
                        className="group-hover:underline after:absolute after:inset-0 after:rounded-xl"
                    >
                        {goal}
                    </Link>
                ) : (
                    goal
                )}
            </h2>
            <p className="mt-1 text-muted-foreground">
                {title}: {signs.map(({ word }) => word).join(", ")}
            </p>
            <p className="mt-2 font-bold">
                {!ready ? (
                    "Coming soon"
                ) : done ? (
                    <span className="flex items-center gap-1.5">
                        <Check aria-hidden="true" className="size-5 text-match" strokeWidth={2.6} />
                        Done
                    </span>
                ) : next ? (
                    <span className="inline-block rounded-full bg-saffron px-3.5 py-1 text-night">
                        {amount ?? "Next"}
                    </span>
                ) : (
                    (amount ?? count(signs.length, "sign"))
                )}
            </p>
            {ready && reviewed !== undefined && (
                <p className="mt-2">
                    <ReviewChip reviewed={reviewed} />
                </p>
            )}
        </li>
    );
}

type Props = {
    units: OutlineUnit[];
    /** The ids of the lessons in which a signer approved every sign. */
    reviewed: string[];
    source: CourseSource;
};

/** Learn: the next lesson with Mor's tail, and every lesson. */
export function CourseMap({ units, reviewed, source }: Props) {
    const { ready, state } = useProgress();
    const { learned, lit, total, next, heading, line, action } = learnSummary(units, state);
    // The progress comes after the first paint. Keep its place until then, but show no numbers.
    const wait = ready ? "" : "invisible";
    return (
        <>
            <section className={`${WIDE} -mt-4 bg-night text-white [--focus:#fff] md:-mt-8`}>
                <div className="mx-auto grid max-w-280 items-center gap-4 px-4 py-5 sm:grid-cols-2 sm:gap-8 md:px-8">
                    <div>
                        {next && <p className={`text-lg md:text-xl ${wait}`}>{line}</p>}
                        <h1
                            tabIndex={-1}
                            className="mt-1 text-[clamp(2.25rem,5vw,4rem)] leading-[0.95] font-extrabold tracking-tight text-balance"
                        >
                            <span className="sr-only">Learn: </span>
                            <span className={wait}>{heading}</span>
                        </h1>
                        {!next && (
                            <p className={`mt-2 text-lg md:mt-4 md:text-xl ${wait}`}>{line}</p>
                        )}
                        <Link
                            href={action.href}
                            className={buttonVariants({
                                size: "lg",
                                className: `mt-4 md:mt-6 ${wait}`,
                            })}
                        >
                            {action.label}
                        </Link>
                    </div>
                    <MorTail
                        units={units}
                        learned={learned}
                        still
                        className="mx-auto w-full max-w-64 sm:max-w-none max-sm:[@media(max-height:700px)]:max-w-40"
                    />
                </div>
            </section>

            <p className="mt-5 text-muted-foreground md:mt-8">
                <strong className={`text-foreground ${wait}`}>
                    {lit} of {total} feathers lit.
                </strong>{" "}
                You can open any lesson that is ready.
            </p>
            <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-8 md:mt-6 lg:grid-cols-4 lg:gap-x-6">
                {units.flatMap(({ colour, lessons }) =>
                    lessons.map((lesson) => (
                        <LessonCard
                            key={lesson.id}
                            lesson={lesson}
                            colour={colour}
                            learned={learned}
                            done={isDone(state, lesson)}
                            next={ready && lesson.id === next?.id}
                            reviewed={
                                reviewed.length > 0 ? reviewed.includes(lesson.id) : undefined
                            }
                        />
                    )),
                )}
            </ul>
            {/* The same label on every lesson says nothing, so say it once. */}
            {reviewed.length === 0 && (
                <p className="mt-10 flex flex-wrap items-center gap-3 text-muted-foreground">
                    <ReviewChip reviewed={false} />
                    This is true for every sign until a signer approves it.
                </p>
            )}
            {source === "bundled" && (
                <p className="mt-4 text-muted-foreground">
                    These lessons came with the site. Newer changes can be missing.
                </p>
            )}
            {state.xp > 0 && (
                <aside className="mt-10 max-w-md" aria-label="Today">
                    <Today />
                </aside>
            )}
        </>
    );
}
