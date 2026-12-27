"use client";

import { CircleHelp, CircleX, CircleCheck, Lock, Search } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useId, useState } from "react";
import { learnSummary } from "@/lib/learn-summary";
import { findSigns, nearestSign, type PracticeSign, type PracticeUnit } from "@/lib/practice/signs";
import type { PracticeOutcome } from "@/lib/progress/state";
import { Feather } from "../feather";
import { MorCircle } from "../mor";
import { PageHeading } from "../page-heading";
import { useProgress } from "../progress-provider";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { ReviewChip } from "../ui/review-chip";
import { Toggle } from "../ui/toggle";

const LAST: Record<PracticeOutcome, { Icon: typeof CircleHelp; text: string }> = {
    looks_like: { Icon: CircleCheck, text: "Last time: looks like" },
    does_not_look_like: { Icon: CircleX, text: "Last time: does not look like" },
    not_sure: { Icon: CircleHelp, text: "Last time: not sure" },
};

function SignLink({ sign, last }: { sign: PracticeSign; last?: PracticeOutcome }) {
    const { ready } = useProgress();
    const { Icon, text } = last ? LAST[last] : { Icon: null, text: "Not practised yet" };
    return (
        <Link
            href={`/practice/${sign.slug}`}
            className="grid h-full min-h-23 content-center gap-1 rounded-xl border-2 border-transparent bg-muted px-4 py-3.5 transition-colors hover:border-input"
        >
            <strong className="font-heading text-xl leading-tight font-extrabold sm:text-2xl">
                {sign.word}
            </strong>{" "}
            {/* The progress comes after the first paint. Keep its place until then. */}
            <span
                className={`flex items-center gap-1.5 text-sm leading-tight ${
                    last ? "font-semibold" : "text-muted-foreground"
                } ${ready ? "" : "invisible"}`}
            >
                {Icon && <Icon aria-hidden="true" className="size-4 shrink-0" />}
                {text}
            </span>
            {sign.reviewed && (
                <span>
                    <ReviewChip reviewed />
                </span>
            )}
        </Link>
    );
}

type Props = {
    units: PracticeUnit[];
    /** False if the sign checker is not on this site yet. */
    checkerReady: boolean;
    /** Show only the signs of this lesson at first. "Practise these signs" uses it. */
    lesson?: PracticeLesson;
};

export type PracticeLesson = { id: string; title: string; signs: string[] };

/** The sign picker for an address like /practice?lesson=greetings-1. */
export function SignPickerFromAddress({
    lessons,
    ...props
}: Omit<Props, "lesson"> & { lessons: PracticeLesson[] }) {
    const id = useSearchParams().get("lesson");
    return <SignPicker key={id} {...props} lesson={lessons.find((lesson) => lesson.id === id)} />;
}

/** Practice, step 1: pick a sign. */
export function SignPicker({ units, checkerReady, lesson }: Props) {
    const { state } = useProgress();
    const [search, setSearch] = useState("");
    const [mine, setMine] = useState(false);
    const [inLesson, setInLesson] = useState(lesson !== undefined);
    const searchId = useId();

    const all = units.flatMap(({ signs }) => signs);
    const { learned } = learnSummary([], state);
    const found = findSigns(
        units,
        search,
        ({ slug }) =>
            (!mine || learned.has(slug)) && (!inLesson || !lesson || lesson.signs.includes(slug)),
    );
    const total = found.reduce((sum, { signs }) => sum + signs.length, 0);
    const near = search.trim() ? nearestSign(all, search) : undefined;
    const reset = () => {
        setSearch("");
        setMine(false);
        setInLesson(false);
    };

    return (
        <div>
            <PageHeading>Practice</PageHeading>
            <p className="mt-3 max-w-[60ch] text-lg md:text-xl">
                Pick a sign. Sign it to your camera for 3 seconds. Sanket tells you if it looks
                right.
            </p>
            <p className="mt-3 flex items-start gap-2.5 font-semibold text-match">
                <Lock aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
                Sanket checks your sign on this device. Your video is not sent anywhere or saved.
            </p>
            {!checkerReady && (
                <p className="mt-5 rounded-lg border p-3">
                    <strong>The camera check is not ready yet.</strong> You can look at the signs
                    now.
                </p>
            )}
            <div className="mt-7 flex flex-wrap items-center gap-3">
                <div className="relative min-w-60 flex-1 [&_input]:pl-12">
                    <label htmlFor={searchId} className="sr-only">
                        Search signs
                    </label>
                    <Search
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-4 z-10 size-5 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                        id={searchId}
                        type="search"
                        placeholder="Search signs"
                        autoComplete="off"
                        value={search}
                        onValueChange={setSearch}
                    />
                </div>
                {lesson && (
                    <Toggle pressed={inLesson} onPressedChange={setInLesson}>
                        {lesson.title}
                    </Toggle>
                )}
                <Toggle pressed={mine} onPressedChange={setMine}>
                    From my lessons
                </Toggle>
            </div>
            <p role="status" className="sr-only">
                {(search || mine || inLesson) && `${total} ${total === 1 ? "sign" : "signs"}`}
            </p>

            {found.map(({ id, title, colour, signs }) => (
                <section key={id} aria-labelledby={`practice-${id}`} className="mt-8">
                    <h2
                        id={`practice-${id}`}
                        className="flex items-center gap-3 text-3xl leading-tight font-extrabold"
                    >
                        <svg viewBox="-60 -78 120 312" aria-hidden="true" className="w-4">
                            <Feather colour={colour} />
                        </svg>
                        {title}
                    </h2>
                    <ul className="mt-3.5 grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-3 lg:grid-cols-4">
                        {signs.map((sign) => (
                            <li key={sign.slug}>
                                <SignLink
                                    sign={sign}
                                    last={
                                        Object.hasOwn(state.practice, sign.slug)
                                            ? state.practice[sign.slug].outcome
                                            : undefined
                                    }
                                />
                            </li>
                        ))}
                    </ul>
                </section>
            ))}

            {total === 0 && (
                <div className="mt-10 grid items-center gap-5 sm:grid-cols-[10rem_1fr] sm:gap-8">
                    <MorCircle mood="miss" className="w-32 sm:w-40" />
                    <div className="grid justify-items-start gap-3">
                        <h2 className="text-3xl leading-tight font-extrabold break-words">
                            {search.trim()
                                ? `No signs match “${search.trim()}”`
                                : mine
                                  ? "No signs from your lessons yet"
                                  : "The camera cannot check these signs yet"}
                        </h2>
                        {near ? (
                            <p>
                                Did you mean{" "}
                                <Link
                                    href={`/practice/${near.slug}`}
                                    className="font-bold underline"
                                >
                                    {near.word}
                                </Link>
                                ?
                            </p>
                        ) : (
                            !search.trim() &&
                            mine && <p>A sign comes here when you get it right in a lesson.</p>
                        )}
                        <Button variant="outline" onClick={reset}>
                            Show all {all.length} signs
                        </Button>
                    </div>
                </div>
            )}

            {/* The same label on every sign says nothing, so say it once. */}
            {all.every(({ reviewed }) => !reviewed) && (
                <p className="mt-8 flex flex-wrap items-center gap-3 text-muted-foreground">
                    <ReviewChip reviewed={false} />
                    This is true for every sign until a signer approves it.
                </p>
            )}
        </div>
    );
}
