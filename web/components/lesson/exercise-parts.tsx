"use client";

import { cn } from "cn";
import { Play } from "lucide-react";
import { createContext, useContext } from "react";
import { SIGNERS, type SignerId } from "@/lib/avatar/address";
import type { PlayerState } from "@/lib/avatar/state";
import { optionForKey } from "@/lib/lesson/screen";
import { SignClip } from "../avatar/sign-clip";
import { MorCircle } from "../mor";
import { Button } from "../ui/button";

/** What a lesson needs to know about one of its signs. */
export type LessonSign = {
    slug: string;
    word: string;
    steps: string[];
    /** The address of its avatar clip (`clipUrl`), or null if it has none yet. */
    clip: string | null;
    /** The name that the sign model uses, or null if the camera cannot check this sign. */
    includeClass: string | null;
};

export type ClipProps = {
    sign: LessonSign;
    /** The address of the avatar model, or null if there is none. */
    model: string | null;
    /** What the picture shows, for a screen reader. It must not give the answer away. */
    label: string;
    autoPlay?: boolean;
    /** Show the written steps when there is no clip. Leave it out where the steps give the answer. */
    steps?: boolean;
    /** Each new status of the avatar, for example "error" when the clip did not load. */
    onStatus?: (status: PlayerState["status"]) => void;
};

/** Who signs this lesson. It gives the background that belongs to the avatar. */
export const LessonSigner = createContext<SignerId>("noor");

/** The avatar of a sign, or a short note and the written steps while it has no clip. */
export function ExerciseClip({
    sign,
    model,
    label,
    autoPlay = true,
    steps = true,
    onStatus,
}: ClipProps) {
    const signer = useContext(LessonSigner);
    if (sign.clip === null || model === null) {
        return (
            <div className="flex items-center gap-4 rounded-2xl bg-stage p-4">
                <MorCircle mood="think" className="w-16 shrink-0" />
                <div>
                    <p>The animation of this sign is not ready yet.</p>
                    {steps && sign.steps.length > 0 && (
                        <ol className="mt-2 list-decimal space-y-1 pl-5">
                            {sign.steps.map((step) => (
                                <li key={step}>{step}</li>
                            ))}
                        </ol>
                    )}
                </div>
            </div>
        );
    }
    return (
        <SignClip
            slug={sign.slug}
            label={label}
            model={model}
            clip={sign.clip}
            background={SIGNERS[signer].background}
            autoPlay={autoPlay}
            onStatus={onStatus}
        />
    );
}

type Option = { value: string; label: string };

type ChoiceProps = {
    /** For a screen reader: what to choose. */
    legend: string;
    options: readonly Option[];
    chosen: string | null;
    onChoose: (value: string) => void;
    /** After "Check" the answer is fixed. */
    disabled: boolean;
    /** A button in each option, for example "Play clip 1". */
    extra?: (option: Option, index: number) => React.ReactNode;
};

/**
 * A radio group. The arrow keys move between the options, as in every radio group, and the number
 * keys 1 to 4 choose one.
 */
export function ChoiceList({ legend, options, chosen, onChoose, disabled, extra }: ChoiceProps) {
    return (
        <fieldset
            disabled={disabled}
            onKeyDown={(event) => {
                const index = optionForKey(event.key, options.length);
                if (index === null || disabled) return;
                event.preventDefault();
                onChoose(options[index].value);
            }}
        >
            <legend className="sr-only">{legend}</legend>
            <div className="grid gap-3">
                {options.map((option, i) => {
                    const on = chosen === option.value;
                    return (
                        <div
                            key={option.value}
                            className={cn(
                                "flex min-h-14 items-center gap-3 rounded-xl border-2 bg-card pr-2 has-focus-visible:ring-3 has-focus-visible:ring-ring",
                                on ? "border-primary bg-accent" : "border-input",
                            )}
                        >
                            <label className="flex min-h-14 flex-1 cursor-pointer items-center gap-3 py-2 pl-4 text-lg font-bold">
                                <input
                                    type="radio"
                                    name={legend}
                                    value={option.value}
                                    checked={on}
                                    onChange={() => onChoose(option.value)}
                                    className="sr-only"
                                />
                                <span
                                    aria-hidden="true"
                                    className={cn(
                                        "grid size-7 shrink-0 place-items-center rounded-md border text-sm",
                                        on && "border-primary bg-primary text-primary-foreground",
                                    )}
                                >
                                    {i + 1}
                                </span>
                                {option.label}
                                {/* Not by colour alone. A screen reader says "checked" by itself. */}
                                {on && (
                                    <span
                                        aria-hidden="true"
                                        className="ml-auto text-sm font-normal"
                                    >
                                        Chosen
                                    </span>
                                )}
                            </label>
                            {extra?.(option, i)}
                        </div>
                    );
                })}
            </div>
        </fieldset>
    );
}

/** A small "Play clip 1" button. */
export function PlayButton({
    name,
    onPlay,
    disabled,
}: {
    name: string;
    onPlay: () => void;
    disabled?: boolean;
}) {
    return (
        <Button variant="outline" onClick={onPlay} disabled={disabled}>
            <Play aria-hidden="true" />
            Play {name}
        </Button>
    );
}
