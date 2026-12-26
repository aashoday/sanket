"use client";

import { Check, CircleHelp, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { cn } from "cn";
import type { PracticeResult } from "@/lib/practice/controller";
import type { PracticeOutcome } from "@/lib/progress/state";
import styles from "./practice.module.css";

const LOOKS: Record<PracticeOutcome, { Icon: typeof Check; card: string; icon: string }> = {
    looks_like: { Icon: Check, card: "bg-match-soft", icon: "bg-match" },
    does_not_look_like: { Icon: X, card: "bg-nomatch-soft", icon: "bg-nomatch" },
    not_sure: { Icon: CircleHelp, card: "bg-unsure-soft", icon: "bg-muted-foreground" },
};

/**
 * The words of each result (docs/web/design.md, "All Practice texts"). A sign without a clip has no
 * avatar to look at, so its words do not speak of one.
 */
export function resultText(outcome: PracticeOutcome, word: string, hasClip: boolean) {
    switch (outcome) {
        case "looks_like":
            return {
                heading: `Looks like “${word}”`,
                body: hasClip
                    ? "Your hand shape and movement look like the avatar’s."
                    : "Your hand shape and movement look right.",
            };
        case "does_not_look_like":
            return {
                heading: `Does not look like “${word}” yet`,
                body: hasClip
                    ? "Watch the avatar at half speed (0.5×) and try again. Look at where the hand starts and which way it moves."
                    : "Try again. Think about where the hand starts and which way it moves.",
            };
        case "not_sure":
            return {
                heading: "I’m not sure",
                body: "Sanket could not tell this time. Try again in good light, with your face and both hands inside the dotted line.",
            };
    }
}

function xpText({ outcome, earned }: PracticeResult): string {
    if (earned === 0) return "You have the most XP for this sign today.";
    return outcome === "looks_like" ? `+${earned} XP` : `+${earned} XP for practising`;
}

type Props = { result: PracticeResult; word: string; hasClip: boolean };

export function ResultCard({ result, word, hasClip }: Props) {
    const { Icon, card, icon } = LOOKS[result.outcome];
    const { heading, body } = resultText(result.outcome, word, hasClip);
    const title = useRef<HTMLHeadingElement>(null);
    // The record button is gone, so the focus moves to the result. A screen reader then reads it.
    useEffect(() => title.current?.focus(), [result]);
    return (
        <>
            <div
                className={cn(
                    "grid grid-cols-[3.5rem_1fr] gap-4 rounded-xl p-5",
                    card,
                    styles.result,
                )}
            >
                <span
                    className={cn("grid size-14 place-items-center rounded-full text-card", icon)}
                >
                    <Icon aria-hidden="true" className="size-8" strokeWidth={2.6} />
                </span>
                <div>
                    <h3
                        ref={title}
                        tabIndex={-1}
                        className="text-3xl leading-tight font-extrabold outline-none"
                    >
                        {heading}
                    </h3>
                    <p className="mt-1.5">{body}</p>
                    <p className="mt-1.5 font-bold">{xpText(result)}</p>
                </div>
            </div>
            <p className="text-muted-foreground">
                Sanket can be wrong. It helps you practise. It is not a test. Only a fluent signer
                can tell you for sure.
            </p>
        </>
    );
}
