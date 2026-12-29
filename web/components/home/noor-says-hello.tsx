"use client";

import { Play, RotateCcw } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { SIGNERS } from "@/lib/avatar/address";
import type { PlayerState } from "@/lib/avatar/state";
import { AvatarPlayer, type AvatarPlayerHandle } from "../avatar/avatar-player";
import type { Hello } from "../lesson/new-signer";
import { MorCircle } from "../mor";
import { Button, buttonVariants } from "../ui/button";
import { ReviewChip } from "../ui/review-chip";

type Props = {
    /** The address of Noor's avatar, or null if there is none. */
    model: string | null;
    /** Null if "Hello" has no clip. Then the section has only the picture. */
    hello: Hello | null;
};

/**
 * Mor and Noor on Home. It starts with a picture, and loads the avatar only when the learner asks
 * for it, so that Home stays fast.
 */
export function NoorSaysHello({ model, hello }: Props) {
    const player = useRef<AvatarPlayerHandle>(null);
    const [show, setShow] = useState<"picture" | "avatar" | "failed">("picture");
    const moving = show === "avatar";

    const onStatus = (next: PlayerState["status"]) => {
        // The picture comes back, and the button stays, so the keyboard keeps its place.
        if (next === "error") setShow("failed");
        // With reduced motion the player waits for a Play button, but the learner pressed one.
        if (next === "ready") player.current?.play();
    };

    return (
        <div className="mx-auto grid max-w-280 items-center gap-8 px-4 py-12 md:px-8 md:py-16 lg:grid-cols-2 lg:gap-12">
            <div>
                <h2 className="max-w-[12em] text-4xl leading-none font-extrabold text-balance md:text-6xl">
                    Mor says hello, Noor shows you how
                </h2>
                <p className="mt-5 max-w-[40ch] text-xl">
                    His tail is an open hand. He goes with you from sign to sign, and five signers
                    show you the signs.
                </p>
                <div className="mt-7 flex flex-wrap gap-3">
                    <Link
                        href="/learn/greetings-1"
                        className={buttonVariants({ variant: "panel", size: "lg" })}
                    >
                        Learn “Hello”
                    </Link>
                    {model && hello && (
                        <Button
                            variant="outline-panel"
                            size="lg"
                            onClick={() => (moving ? player.current?.restart() : setShow("avatar"))}
                        >
                            {moving ? (
                                <RotateCcw aria-hidden="true" />
                            ) : (
                                <Play aria-hidden="true" />
                            )}
                            {moving ? "Watch again" : "Watch Noor"}
                        </Button>
                    )}
                </div>
                {show === "failed" && (
                    <p role="alert" className="mt-4 max-w-[40ch] font-bold">
                        The avatar did not load. Check your connection and try again, or use another
                        browser.
                    </p>
                )}
                {hello && (
                    <p className="mt-5 [&_*]:border-current [&_*]:text-panel-ink">
                        <ReviewChip reviewed={hello.reviewed} />
                    </p>
                )}
            </div>
            <div className="relative mx-auto w-full max-w-120 pb-10 pl-14 sm:pl-24">
                <div className="aspect-square">
                    {moving && model && hello ? (
                        <AvatarPlayer
                            ref={player}
                            label="Noor signs “Hello”"
                            model={model}
                            clip={hello.clip}
                            background={SIGNERS.noor.background}
                            onStatus={onStatus}
                        />
                    ) : (
                        <Image
                            src="/signers/noor-hello.webp"
                            alt="Noor signs “Hello”"
                            width={720}
                            height={720}
                            unoptimized
                            className="size-full rounded-xl object-cover"
                        />
                    )}
                </div>
                <MorCircle
                    mood="hello"
                    className="pointer-events-none absolute bottom-0 left-0 w-34 sm:w-48"
                />
            </div>
        </div>
    );
}
