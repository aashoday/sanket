"use client";

import { cn } from "cn";
import { createContext, useContext } from "react";
import { SIGNERS, type SignerId } from "@/lib/avatar/address";
import type { PlayerState } from "@/lib/avatar/state";
import { optionForKey } from "@/lib/lesson/screen";
import type { LessonSign } from "@/lib/lesson/signs";
import { AvatarPlayer } from "../avatar/avatar-player";
import { SignClip } from "../avatar/sign-clip";
import { MorCircle } from "../mor";

export type { LessonSign };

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

type PictureProps = Pick<ClipProps, "sign" | "model" | "label" | "onStatus"> & {
    /** 1 is the speed of the signer, 0.5 is half, and 0 stands still. */
    speed: number;
    /** A press on the picture does the same as the button of its tile. */
    onPress?: () => void;
    className?: string;
};

/** The avatar in an answer tile. It repeats its sign, so the learner can compare the tiles. */
export function ClipPicture({
    sign,
    model,
    label,
    speed,
    onStatus,
    onPress,
    className,
}: PictureProps) {
    const signer = useContext(LessonSigner);
    if (sign.clip === null || model === null) {
        return (
            <div className="p-3 text-sm">
                <p>The animation of this sign is not ready yet.</p>
                {sign.steps.length > 0 && (
                    <ol className="mt-2 list-decimal space-y-1 pl-5">
                        {sign.steps.map((step) => (
                            <li key={step}>{step}</li>
                        ))}
                    </ol>
                )}
            </div>
        );
    }
    return (
        <div
            className={cn("h-44 sm:h-60", onPress && "cursor-pointer", className)}
            // Only for a mouse or a finger. The keyboard and a screen reader use the button.
            onClick={(event) => {
                if (!(event.target as Element).closest("button")) onPress?.();
            }}
        >
            <AvatarPlayer
                close
                loop
                label={label}
                model={model}
                clip={sign.clip}
                speed={speed}
                background={SIGNERS[signer].background}
                onStatus={onStatus}
                className="rounded-b-none"
            />
        </div>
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
    /** A picture in each option. Then the options are in 2 columns. */
    picture?: (option: Option, index: number) => React.ReactNode;
};

/**
 * A radio group. The arrow keys move between the options, as in every radio group, and the number
 * keys 1 to 4 choose one.
 */
export function ChoiceList({ legend, options, chosen, onChoose, disabled, picture }: ChoiceProps) {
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
            <div className={cn("grid gap-3", picture && "grid-cols-2")}>
                {options.map((option, i) => {
                    const on = chosen === option.value;
                    return (
                        <div
                            key={option.value}
                            className={cn(
                                "flex min-h-14 flex-col justify-end overflow-hidden rounded-xl border-2 bg-card has-focus-visible:ring-3 has-focus-visible:ring-ring",
                                on ? "border-primary bg-accent" : "border-input",
                            )}
                        >
                            {picture?.(option, i)}
                            <label
                                className={cn(
                                    "flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2 text-lg font-bold",
                                    picture && "flex-wrap gap-x-2 px-3",
                                )}
                            >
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
                        </div>
                    );
                })}
            </div>
        </fieldset>
    );
}
