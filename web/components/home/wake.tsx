"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { reducedMotion } from "@/lib/motion";
import { playCue } from "@/lib/sound";
import { Feather } from "../feather";
import { MorFigure, type Mood } from "../mor";
import { buttonVariants } from "../ui/button";
import { part, soft, useProgressOf } from "./scroll";
import styles from "./story.module.css";

/** The pictures inside the heading. They change once around, and stop at the first one. */
const PICTURES = [
    "noor-hello",
    "ayaan-thank-you",
    "kiran-good-morning",
    "maya-good-morning",
    "dev-mother",
];
const NEXT_PICTURE_MS = 950;

/** x and y in percent of the screen, the width in pixels, the turn, and how far away (0 is near). */
const FEATHERS = [
    [6, 30, 96, -32, 0],
    [15, 62, 54, 40, 1],
    [3, 78, 74, 12, 0],
    [24, 84, 40, -58, 2],
    [11, 12, 38, 66, 2],
    [30, 10, 30, -20, 2],
    [93, 26, 104, 28, 0],
    [84, 58, 58, -36, 1],
    [97, 74, 80, -10, 0],
    [76, 86, 40, 52, 2],
    [88, 10, 40, -70, 2],
    [69, 9, 28, 24, 2],
] as const;
const COLOURS = ["yellow", "teal", "mint", "blue"] as const;

/** From the back to the front. The last one is the sun, which becomes the next scene. */
const RINGS = ["#ff7a45", "#bfe6e1", "#2549c9", "#ffd23f"];

/** The first scene: Mor in the night. With the scroll, the sun behind him fills the screen. */
export function Wake() {
    const scene = useRef<HTMLElement>(null);
    const pin = useRef<HTMLDivElement>(null);
    const mor = useRef<HTMLButtonElement>(null);
    const [picture, setPicture] = useState(0);
    const [mood, setMood] = useState<{ name: Mood; taps: number }>({ name: "wave", taps: 0 });

    useEffect(() => {
        if (reducedMotion()) return;
        let turns = 0;
        const timer = setInterval(() => {
            turns += 1;
            setPicture(turns % PICTURES.length);
            if (turns === PICTURES.length) clearInterval(timer);
        }, NEXT_PICTURE_MS);
        return () => clearInterval(timer);
    }, []);

    useProgressOf(scene, (progress) => {
        const box = pin.current;
        if (!box || reducedMotion()) return;
        const { clientWidth: width, clientHeight: height } = box;
        // The sun is as large as in the styles, and grows until it covers the corners.
        const sun = Math.min(height * 0.34, width * 0.62) || 1;
        const full = (Math.hypot(width / 2, height) * 1.02) / sun;
        RINGS.forEach((_, i) => {
            const grow = soft(part(0.12 + i * 0.07, 0.72 + i * 0.07, progress));
            const front = i === RINGS.length - 1;
            const from = front ? 1 : 0.94;
            const size = from + ((front ? full : full * 1.25) - from) * grow;
            box.style.setProperty(`--ring-${i}`, size.toFixed(3));
        });
        box.style.setProperty("--progress", progress.toFixed(4));
        box.style.setProperty("--down", `${(soft(part(0.45, 0.95, progress)) * 105).toFixed(1)}%`);
        box.style.setProperty("--nearer", (1 + 0.12 * part(0, 0.45, progress)).toFixed(3));
    });

    useEffect(() => {
        const follow = (event: PointerEvent) => {
            const box = mor.current?.getBoundingClientRect();
            if (!box || reducedMotion()) return;
            const dx = event.clientX - box.x - box.width / 2;
            const dy = event.clientY - box.y - box.height / 2;
            const length = Math.hypot(dx, dy) || 1;
            const reach = Math.min(10, length / 14);
            mor.current?.style.setProperty("--look-x", `${((dx / length) * reach).toFixed(1)}px`);
            mor.current?.style.setProperty("--look-y", `${((dy / length) * reach).toFixed(1)}px`);
        };
        window.addEventListener("pointermove", follow);
        return () => window.removeEventListener("pointermove", follow);
    }, []);

    return (
        <section ref={scene} data-mood="wave" className={styles.wake}>
            <div ref={pin} className={styles.pin}>
                <div aria-hidden="true">
                    {FEATHERS.map(([x, y, width, turn, far], i) => (
                        <svg
                            key={i}
                            viewBox="-70 -90 140 330"
                            className={styles.drifting}
                            data-far={far}
                            style={
                                {
                                    left: `${x}%`,
                                    top: `${y}%`,
                                    width,
                                    "--turn": `${turn}deg`,
                                } as React.CSSProperties
                            }
                        >
                            <Feather colour={COLOURS[i % COLOURS.length]} />
                        </svg>
                    ))}
                </div>
                <div className={styles.say}>
                    <h1 tabIndex={-1}>
                        Learn Indian <br />
                        Sign{" "}
                        <span aria-hidden="true" className={styles.chip}>
                            {PICTURES.map((name, i) => (
                                <Image
                                    key={name}
                                    src={`/signers/${name}.webp`}
                                    alt=""
                                    width={320}
                                    height={240}
                                    unoptimized
                                    data-on={i === picture}
                                />
                            ))}
                        </span>{" "}
                        Language
                    </h1>
                    <p className={styles.lead}>Short lessons for your first 40 signs.</p>
                    <div className="mt-1 flex flex-wrap justify-center gap-3">
                        <Link
                            href="/learn"
                            className={buttonVariants({ size: "lg", className: "rounded-full" })}
                        >
                            Start learning
                        </Link>
                        <Link
                            href="/practice"
                            className={buttonVariants({
                                variant: "clear",
                                size: "lg",
                                className: "rounded-full",
                            })}
                        >
                            Practise a sign
                        </Link>
                    </div>
                </div>
                {RINGS.map((colour, i) => (
                    <div
                        key={colour}
                        aria-hidden="true"
                        className={styles.ring}
                        style={{ background: colour, scale: `var(--ring-${i}, 1)` }}
                    />
                ))}
                <button
                    ref={mor}
                    type="button"
                    aria-label="Say hello to Mor"
                    className={styles.mor}
                    onClick={() => {
                        setMood(({ taps }) => ({ name: "cheer", taps: taps + 1 }));
                        playCue("right", 6);
                    }}
                >
                    <svg viewBox="-34 -14 460 420" aria-hidden="true">
                        <MorFigure key={mood.taps} mood={mood.name} animated />
                    </svg>
                </button>
            </div>
        </section>
    );
}
