"use client";

import { cn } from "cn";
import { Check, CircleHelp, RotateCcw } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import type { FeedbackText } from "@/lib/lesson/feedback";
import type { FeedbackResult } from "@/lib/lesson/run";
import { playCue, type Cue } from "@/lib/sound";
import { Feather, type FeatherColour } from "../feather";
import { MorCircle, type Mood } from "../mor";
import { LightingFeather } from "../mor-tail";
import { Button } from "../ui/button";
import styles from "./lesson.module.css";

const LOOKS: Record<
    FeedbackResult,
    { Icon: typeof Check; mood: Mood; cue: Cue; card: string; title: string }
> = {
    right: {
        Icon: Check,
        mood: "wave",
        cue: "right",
        card: "bg-match-soft",
        title: "text-match",
    },
    wrong: {
        Icon: RotateCcw,
        mood: "think",
        cue: "not-this-time",
        card: "bg-nomatch-soft",
        title: "text-nomatch",
    },
    unsure: {
        Icon: CircleHelp,
        mood: "think",
        cue: "not-sure",
        card: "bg-unsure-soft",
        title: "text-foreground",
    },
};

/** The note of the feather that lights. */
const LIGHT_NOTE = 5;

function NewFeather({ colour }: { colour: FeatherColour }) {
    const id = useId();
    return (
        <svg
            viewBox="-60 -82 120 316"
            aria-hidden="true"
            data-testid="new-feather"
            className="w-7 self-center overflow-visible @max-[19rem]:hidden @md:w-11"
        >
            <defs>
                <Feather id={`${id}off`} colour="off" />
                <Feather id={`${id}lit`} colour={colour} />
            </defs>
            <LightingFeather off={`#${id}off`} lit={`#${id}lit`} at={260} />
        </svg>
    );
}

type Props = {
    /** From `feedbackText`. Give the card a `key` for each question, so that it starts again. */
    text: FeedbackText;
    /** The colour of the unit, for the feather that lights. */
    colour: FeatherColour;
    onContinue: () => void;
    /** Plays the clip of the right sign again. Leave it out when there is no clip. */
    onWatchAgain?: () => void;
};

/** What the learner sees after an answer. The words come from `feedbackText`. */
export function FeedbackCard({ text, colour, onContinue, onWatchAgain }: Props) {
    const { result, heading, body, lights } = text;
    const { Icon, mood, cue, card, title } = LOOKS[result];
    const bodyId = useId();
    const focus = useRef<HTMLHeadingElement>(null);
    // The focus moves to the heading, so a screen reader reads it with the text below it.
    useEffect(() => {
        focus.current?.focus();
        playCue(cue, lights === null ? undefined : LIGHT_NOTE);
    }, [cue, lights]);
    const watch = result === "right" ? undefined : onWatchAgain;
    return (
        <div className={cn("@container rounded-xl", card, styles.card)}>
            <div className="flex items-start gap-3 p-3 @md:items-center @md:gap-5 @md:p-5">
                <MorCircle mood={mood} animated className="w-14 shrink-0 @md:w-30" />
                <div className="min-w-0 flex-1">
                    <h2
                        ref={focus}
                        tabIndex={-1}
                        aria-describedby={bodyId}
                        className={cn(
                            "flex items-center gap-2 text-2xl leading-tight @md:text-3xl font-extrabold outline-none!",
                            title,
                        )}
                    >
                        <Icon
                            aria-hidden="true"
                            className={cn("size-7 shrink-0", styles.icon)}
                            strokeWidth={2.8}
                        />
                        {heading}
                    </h2>
                    <p id={bodyId} className="mt-0.5 leading-snug">
                        {body}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2.5 *:flex-1">
                        {watch && (
                            <Button size="lg" onClick={watch}>
                                Watch again
                            </Button>
                        )}
                        <Button
                            size="lg"
                            variant={watch ? "outline" : "default"}
                            onClick={onContinue}
                        >
                            Continue
                        </Button>
                    </div>
                </div>
                {lights !== null && <NewFeather colour={colour} />}
            </div>
        </div>
    );
}
