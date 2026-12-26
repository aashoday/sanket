"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { FIRST_SIGNS } from "@/lib/first-signs";
import { reducedMotion } from "@/lib/motion";
import { playFeather } from "@/lib/sound";
import { Feather } from "./feather";
import { MorFigure } from "./mor";
import { Button } from "./ui/button";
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
            // The tail opens from the middle to the sides, and a wave goes from left to right.
            openAt: Math.round((ROWS[row].radius - ROWS[0].radius) * 0.9 + Math.abs(x - X) * 0.4),
            waveAt: Math.round((x / (2 * X)) * 420),
            /** The notes go up along a row, and each row starts higher. */
            note: Math.round((i / (signs.length - 1)) * 9) - 3 + row * 2,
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
        // Mor blinks only while the pointer moves, so nothing moves for ever.
        let blinkAt = performance.now() + 4000;
        const follow = (event: PointerEvent) => {
            // Ask each time, because the learner can change this setting while the page is open.
            if (reducedMotion()) return;
            const box = svg.current?.getBoundingClientRect();
            if (!box) return;
            if (performance.now() > blinkAt) {
                blinkAt = performance.now() + 3000 + Math.random() * 3000;
                svg.current
                    ?.querySelectorAll("[data-eye]")
                    .forEach((eye) => eye.animate({ scale: ["1 1", "1 .06", "1 1"] }, 170));
            }
            look(event.clientX - box.x - box.width / 2, event.clientY - box.y - box.height * 0.72);
        };
        window.addEventListener("pointermove", follow);
        return () => window.removeEventListener("pointermove", follow);
    }, []);

    function pick(i: number) {
        if (i !== picked) playFeather(FEATHERS[i].note);
        setPicked(i);
    }

    /** The next (1) or the previous (-1) sign. It starts at the first or the last one. */
    function move(by: 1 | -1) {
        const start = picked ?? (by === 1 ? -1 : 0);
        const next = (start + by + FEATHERS.length) % FEATHERS.length;
        pick(next);
        look(FEATHERS[next].x - X, FEATHERS[next].y - Y);
    }

    function surprise() {
        const step = 1 + Math.floor(Math.random() * (FEATHERS.length - 1));
        const next = ((picked ?? 0) + step) % FEATHERS.length;
        pick(next);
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
                        const { word, colour, transform, openAt, waveAt } = FEATHERS[i];
                        return (
                            <g
                                key={word}
                                transform={transform}
                                className={`${styles.feather} ${i === picked ? styles.picked : ""}`}
                                onPointerEnter={() => pick(i)}
                                onPointerDown={() => pick(i)}
                            >
                                <g className={styles.lift}>
                                    <g
                                        key={waves}
                                        className={waves ? styles.wave : styles.open}
                                        style={{ animationDelay: `${waves ? waveAt : openAt}ms` }}
                                    >
                                        <use href={`#feather-${colour}`} />
                                    </g>
                                </g>
                            </g>
                        );
                    })}
                    <circle cx={X} cy={Y - 30} r="214" fill="#ffd23f" />
                    <g transform={`translate(${X - 196} ${Y - 252})`}>
                        <MorFigure mood="wave" animated />
                    </g>
                </svg>
                <button
                    type="button"
                    onClick={surprise}
                    aria-label="Show me a sign"
                    className="absolute bottom-0 left-1/2 aspect-square w-[30.5%] -translate-x-1/2 cursor-pointer rounded-full [--focus:#11216b]"
                />
            </div>
            {/* The buttons stay in their place, so that you can press one again and again. */}
            <div className="mx-auto my-3 flex max-w-104 items-center justify-between gap-1 px-1">
                <Button
                    variant="clear"
                    size="icon"
                    className="rounded-full"
                    aria-label="Previous sign"
                    onClick={() => move(-1)}
                >
                    <ChevronLeft aria-hidden="true" />
                </Button>
                <p
                    role="status"
                    className="flex min-h-14 flex-col items-center justify-center rounded-full bg-white px-4 whitespace-nowrap text-night sm:min-h-11 sm:flex-row sm:items-baseline sm:gap-2 sm:px-5 sm:py-1.5"
                >
                    <strong className="font-heading text-lg leading-tight font-extrabold sm:text-xl md:text-2xl">
                        {sign ? sign.word : "Tap a feather, or Mor"}
                    </strong>
                    {sign && <span className="leading-tight">{sign.unit}</span>}
                </p>
                <Button
                    variant="clear"
                    size="icon"
                    className="rounded-full"
                    aria-label="Next sign"
                    onClick={() => move(1)}
                >
                    <ChevronRight aria-hidden="true" />
                </Button>
            </div>
        </div>
    );
}
