"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { OutlineUnit } from "@/lib/course-outline";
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

/** When the first new feather lights, when Mor celebrates, and the longest time between two. */
const FIRST_LIGHT = 950;
const CELEBRATE = 2350;
const BETWEEN = 620;

/** Where each feather of the open tail is. */
export const placeFeathers = (units: readonly OutlineUnit[]) =>
    units.slice(0, ROWS.length).flatMap(({ title, colour, signs }, row) =>
        signs.map(({ slug, word }, i) => {
            const part = i / Math.max(1, signs.length - 1);
            const angle = -86 + 172 * part;
            const radians = (angle * Math.PI) / 180;
            const { radius, size } = ROWS[row];
            const x = Math.round(X + radius * Math.sin(radians));
            const y = Math.round(Y - radius * Math.cos(radians));
            return {
                slug,
                word,
                unit: title,
                colour,
                x,
                y,
                angle,
                size,
                transform: `translate(${x} ${y}) rotate(${angle.toFixed(1)}) scale(${size})`,
                // The tail opens from the middle to the sides, and a wave goes from left to right.
                openAt: Math.round((radius - ROWS[0].radius) * 0.9 + Math.abs(x - X) * 0.4),
                waveAt: Math.round((x / (2 * X)) * 420),
                /** The notes go up along a row, and each row starts higher. */
                note: Math.round(part * 9) - 3 + row * 2,
            };
        }),
    );

type Props = {
    /** The tail has a row for each of the first 4 units. */
    units: readonly OutlineUnit[];
    /** The slugs of the signs that the learner knows. Only their feathers are lit. Without it, all are lit. */
    learned?: ReadonlySet<string>;
    /**
     * The slugs of the signs that are new. Their feathers light one after the other, and then Mor
     * celebrates. The tail is then only a picture: it has no buttons and names no signs.
     */
    fresh?: readonly string[];
    /** Only a picture of the tail, without buttons. */
    still?: boolean;
    className?: string;
};

/** A feather that lights at a moment, with a ring of light. `off` and `lit` are the ids to use. */
export function LightingFeather({ off, lit, at }: { off: string; lit: string; at: number }) {
    return (
        <g style={{ "--at": `${at}ms` } as React.CSSProperties}>
            <use href={off} />
            <use href={lit} className={styles.lighting} />
            <ellipse
                cy="-12"
                rx="40"
                ry="46"
                fill="none"
                stroke="#ffd23f"
                strokeWidth="7"
                className={styles.burst}
            />
        </g>
    );
}

/** Mor's tail, with one feather for each sign. The page must also have the signs as a list. */
export function MorTail({ units, learned, fresh, still = false, className = "" }: Props) {
    const plain = still || fresh !== undefined;
    const feathers = useMemo(() => placeFeathers(units), [units]);
    const total = feathers.length;
    const lit = learned && feathers.filter(({ slug }) => learned.has(slug)).length;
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

    const lightAt = useMemo(() => {
        const inOrder = feathers.filter(({ slug }) => fresh?.includes(slug));
        inOrder.sort((a, b) => a.x - b.x);
        // With many new feathers, they light faster, so that all are lit before Mor celebrates.
        const room = CELEBRATE - FIRST_LIGHT - 160;
        const step = Math.min(BETWEEN, room / Math.max(1, inOrder.length - 1));
        return new Map(inOrder.map(({ slug }, i) => [slug, Math.round(FIRST_LIGHT + i * step)]));
    }, [feathers, fresh]);

    useEffect(() => {
        if (!fresh || reducedMotion()) return;
        const timers = feathers.flatMap(({ slug, x, y }) => {
            const at = lightAt.get(slug);
            return at === undefined ? [] : [setTimeout(() => look(x - X, y - Y), at - 150)];
        });
        timers.push(
            setTimeout(() => {
                look(0, 1);
                setWaves(1);
            }, CELEBRATE),
        );
        return () => timers.forEach(clearTimeout);
    }, [feathers, fresh, lightAt]);

    function pick(i: number) {
        if (i !== picked) playFeather(feathers[i].note);
        setPicked(i);
    }

    /** The next (1) or the previous (-1) sign. It starts at the first or the last one. */
    function move(by: 1 | -1) {
        const start = picked ?? (by === 1 ? -1 : 0);
        const next = (start + by + total) % total;
        pick(next);
        look(feathers[next].x - X, feathers[next].y - Y);
    }

    function surprise() {
        const step = 1 + Math.floor(Math.random() * (total - 1));
        const next = ((picked ?? 0) + step) % total;
        pick(next);
        setWaves(waves + 1);
        look(feathers[next].x - X, feathers[next].y - Y);
    }

    const sign = picked === null ? null : feathers[picked];
    return (
        <div className={className}>
            <div className="relative">
                <svg
                    ref={svg}
                    viewBox="0 0 1400 886"
                    role="img"
                    aria-label={
                        learned
                            ? `Mor, a blue peacock. ${lit} of ${total} tail feathers are lit`
                            : `Mor, a blue peacock, with ${total} bright tail feathers`
                    }
                    className="block w-full overflow-visible select-none"
                >
                    <defs>
                        {[...new Set(units.map(({ colour }) => colour)), "night-off" as const].map(
                            (colour) => (
                                <Feather key={colour} id={`feather-${colour}`} colour={colour} />
                            ),
                        )}
                    </defs>
                    {/* Drawn last to first, so the near rows go on top. */}
                    {feathers.map((_, n) => {
                        const i = total - 1 - n;
                        const { slug, colour, transform, openAt, waveAt } = feathers[i];
                        const shown = !learned || learned.has(slug) ? colour : "night-off";
                        const light = waves ? undefined : lightAt.get(slug);
                        return (
                            <g
                                key={slug}
                                data-feather={i}
                                transform={transform}
                                className={`${styles.feather} ${i === picked ? styles.picked : ""}`}
                                onPointerEnter={plain ? undefined : () => pick(i)}
                                onPointerDown={plain ? undefined : () => pick(i)}
                            >
                                <g className={styles.lift}>
                                    <g
                                        key={waves}
                                        className={waves ? styles.wave : styles.open}
                                        style={{ animationDelay: `${waves ? waveAt : openAt}ms` }}
                                    >
                                        {light === undefined ? (
                                            <use href={`#feather-${shown}`} />
                                        ) : (
                                            <LightingFeather
                                                off="#feather-night-off"
                                                lit={`#feather-${shown}`}
                                                at={light}
                                            />
                                        )}
                                    </g>
                                </g>
                            </g>
                        );
                    })}
                    <circle cx={X} cy={Y - 30} r="214" fill="#ffd23f" />
                    <g transform={`translate(${X - 196} ${Y - 252})`}>
                        <g className={fresh && waves ? styles.jump : undefined}>
                            <MorFigure mood="wave" animated />
                        </g>
                    </g>
                </svg>
                {!plain && (
                    <button
                        type="button"
                        onClick={surprise}
                        aria-label="Show me a sign"
                        className="absolute bottom-0 left-1/2 aspect-square w-[30.5%] -translate-x-1/2 cursor-pointer rounded-full [--focus:#11216b]"
                    />
                )}
            </div>
            {!plain && (
                <>
                    {" "}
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
                </>
            )}
        </div>
    );
}
