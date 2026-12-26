"use client";

import { useEffect, useRef, useState } from "react";
import { FIRST_SIGNS } from "@/lib/first-signs";
import { Feather } from "./feather";
import styles from "./mor-tail.module.css";

/** The middle of the tail, in the units of the drawing. */
const X = 700;
const Y = 700;
/** One row for each unit: the distance from the middle, and the size of its feathers. */
const ROWS = [
    { radius: 292, size: 0.74 },
    { radius: 384, size: 0.86 },
    { radius: 484, size: 1.06 },
    { radius: 592, size: 1.28 },
];

const FEATHERS = FIRST_SIGNS.flatMap(({ unit, colour, signs }, row) =>
    signs.map((word, i) => {
        const angle = -86 + (172 / (signs.length - 1)) * i;
        const radians = (angle * Math.PI) / 180;
        const x = Math.round(X + ROWS[row].radius * Math.sin(radians));
        const y = Math.round(Y - ROWS[row].radius * Math.cos(radians));
        return {
            word,
            unit,
            colour,
            row,
            x,
            y,
            transform: `translate(${x} ${y}) rotate(${angle.toFixed(1)}) scale(${ROWS[row].size})`,
            delay: row * 90 + Math.round(Math.abs(angle) * 3),
        };
    }),
);
/** Drawn first to last, so the near rows go on top. */
const BACK_TO_FRONT = FEATHERS.map((_, i) => i).reverse();

/** Mor's tail, with one feather for each of the first 40 signs. Home also has the signs as a list. */
export function MorTail({ className = "" }: { className?: string }) {
    const [picked, setPicked] = useState<number | null>(null);
    const [waves, setWaves] = useState(0);
    const svg = useRef<SVGSVGElement>(null);

    function look(dx: number, dy: number) {
        const length = Math.hypot(dx, dy) || 1;
        const reach = Math.min(9, length / 12);
        svg.current?.style.setProperty("--look-x", `${((dx / length) * reach).toFixed(1)}px`);
        svg.current?.style.setProperty("--look-y", `${((dy / length) * reach).toFixed(1)}px`);
    }

    useEffect(() => {
        if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
        const follow = (event: PointerEvent) => {
            const box = svg.current?.getBoundingClientRect();
            if (!box) return;
            look(event.clientX - box.x - box.width / 2, event.clientY - box.y - box.height * 0.72);
        };
        window.addEventListener("pointermove", follow);
        return () => window.removeEventListener("pointermove", follow);
    }, []);

    function surprise() {
        const step = 1 + Math.floor(Math.random() * (FEATHERS.length - 1));
        const next = ((picked ?? 0) + step) % FEATHERS.length;
        setPicked(next);
        setWaves(waves + 1);
        look(FEATHERS[next].x - X, FEATHERS[next].y - Y);
    }

    const sign = picked === null ? null : FEATHERS[picked];
    return (
        <div className={className}>
            <div className="relative">
                <svg
                    ref={svg}
                    viewBox="0 0 1400 886"
                    role="img"
                    aria-label="Mor, a blue peacock, with 40 bright tail feathers"
                    className="block w-full overflow-visible select-none"
                >
                    <defs>
                        {FIRST_SIGNS.map(({ colour }) => (
                            <Feather key={colour} id={`feather-${colour}`} colour={colour} />
                        ))}
                    </defs>
                    {BACK_TO_FRONT.map((i) => {
                        const { word, colour, transform, delay } = FEATHERS[i];
                        return (
                            <g
                                key={word}
                                transform={transform}
                                className={`${styles.feather} ${i === picked ? styles.picked : ""}`}
                                onPointerEnter={() => setPicked(i)}
                                onPointerDown={() => setPicked(i)}
                            >
                                <g className={styles.lift}>
                                    <g
                                        key={waves}
                                        className={waves ? styles.wave : styles.open}
                                        style={{ animationDelay: `${delay}ms` }}
                                    >
                                        <use href={`#feather-${colour}`} />
                                    </g>
                                </g>
                            </g>
                        );
                    })}
                    <circle cx={X} cy={Y - 30} r="214" fill="#ffd23f" />
                    <g transform={`translate(${X - 196} ${Y - 252})`}>
                        <image href="/brand/mor-wave.svg" x="-34" y="6" width="460" height="400" />
                        {/* The same position as the eyes in mor-wave.svg. */}
                        <g transform="translate(196 398) scale(.88) translate(-196 -398) rotate(-3 196 380)">
                            <g className={styles.pupils}>
                                {[167, 225].map((x) => (
                                    <g key={x}>
                                        <circle cx={x} cy="216" r="17" fill="#101a3c" />
                                        <circle cx={x + 6} cy="210" r="5" fill="#fff" />
                                    </g>
                                ))}
                            </g>
                        </g>
                    </g>
                </svg>
                <button
                    type="button"
                    onClick={surprise}
                    aria-label="Show me a sign"
                    className="absolute bottom-0 left-1/2 aspect-square w-[30.5%] -translate-x-1/2 cursor-pointer rounded-full [--focus:#11216b]"
                />
            </div>
            <p
                role="status"
                className="mx-auto my-3 flex w-fit items-baseline gap-2 rounded-full bg-white px-5 py-1.5 whitespace-nowrap text-night"
            >
                <strong className="font-heading text-xl leading-tight font-extrabold md:text-2xl">
                    {sign ? sign.word : "Tap a feather, or Mor"}
                </strong>
                {sign && <span>{sign.unit}</span>}
            </p>
        </div>
    );
}
