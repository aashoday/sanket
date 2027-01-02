"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { SIGNERS } from "@/lib/avatar/address";
import { playCue } from "@/lib/sound";
import { AvatarPlayer } from "../avatar/avatar-player";
import { Feather } from "../feather";
import { useNear } from "./scroll";
import styles from "./story.module.css";

/** In the order of the buttons. The pictures and the clip show "Thank you". */
const WORDS = ["Alright", "Thank you", "Pleased"];
const RIGHT = "Thank you";

type Props = {
    /** The addresses of Ayaan and of the clip of "Thank you". Without them there is a picture. */
    model: string | null;
    clip: string | null;
};

/** One question from a lesson, to try on Home. It saves nothing. */
export function Quiz({ model, clip }: Props) {
    const section = useRef<HTMLElement>(null);
    const near = useNear(section);
    const [picked, setPicked] = useState<string | null>(null);
    const right = picked === RIGHT;

    function pick(word: string) {
        setPicked(word);
        if (word === RIGHT) playCue("right", 3);
        else playCue("not-this-time");
    }

    return (
        <section
            ref={section}
            data-mood={picked === null ? "think" : right ? "cheer" : "miss"}
            className={styles.quiz}
        >
            <div className={styles.columns}>
                <div className="grid gap-5">
                    <h2>What does this sign mean?</h2>
                    <p role="status" className={styles.verdict}>
                        {right && (
                            <>
                                <svg
                                    viewBox="-70 -90 140 330"
                                    aria-hidden="true"
                                    className="w-10 shrink-0"
                                >
                                    <Feather colour="yellow" />
                                </svg>
                                <strong>Yes, that is “{RIGHT}”.</strong>
                            </>
                        )}
                        {picked !== null && !right && (
                            <span>
                                <strong>Not “{picked}”.</strong> Try again.
                            </span>
                        )}
                    </p>
                </div>
                <div className={styles.card}>
                    <div className={styles.stage}>
                        {near && model && clip ? (
                            <AvatarPlayer
                                label="Ayaan makes a sign"
                                model={model}
                                clip={clip}
                                background={SIGNERS.ayaan.background}
                                loop
                            />
                        ) : (
                            <Image
                                src="/signers/ayaan-thank-you.webp"
                                alt="Ayaan makes a sign"
                                width={640}
                                height={480}
                                unoptimized
                                className="size-full object-cover"
                            />
                        )}
                    </div>
                    <div role="group" aria-label="Answers" className={styles.picks}>
                        {WORDS.map((word) => (
                            <button
                                key={word}
                                type="button"
                                data-result={
                                    word !== picked ? undefined : right ? "right" : "wrong"
                                }
                                onClick={() => pick(word)}
                            >
                                {word}
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </section>
    );
}
