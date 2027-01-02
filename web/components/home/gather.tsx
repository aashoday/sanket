"use client";

import { useMemo, useRef } from "react";
import type { OutlineUnit } from "@/lib/course-outline";
import { reducedMotion } from "@/lib/motion";
import { MorTail, placeFeathers } from "../mor-tail";
import { part, soft, useProgressOf } from "./scroll";
import styles from "./story.module.css";

/** The feathers fly in from all sides, one after the other, and become Mor's tail. */
export function Gather({ units }: { units: readonly OutlineUnit[] }) {
    const scene = useRef<HTMLElement>(null);
    const count = useRef<HTMLElement>(null);
    const feathers = useMemo(
        () =>
            placeFeathers(units).map(({ x, y, angle, size }, i) => {
                const way = i * 2.4;
                return {
                    to: { x, y, angle, size },
                    // Always the same places, far out around the tail.
                    from: {
                        x: 700 + Math.cos(way) * (760 + (i % 5) * 150),
                        y: 300 + Math.sin(way) * (520 + (i % 7) * 60),
                        angle: ((i * 97) % 360) - 180,
                        size: size * 0.62,
                    },
                };
            }),
        [units],
    );

    useProgressOf(scene, (progress) => {
        const still = reducedMotion();
        let lit = 0;
        feathers.forEach(({ from, to }, i) => {
            const start = 0.04 + (i / feathers.length) * 0.56;
            const way = still ? 1 : soft(part(start, start + 0.22, progress));
            if (way > 0.97) lit += 1;
            const at = (key: keyof typeof to) => from[key] + (to[key] - from[key]) * way;
            scene.current
                ?.querySelector(`[data-feather="${i}"]`)
                ?.setAttribute(
                    "transform",
                    `translate(${at("x").toFixed(1)} ${at("y").toFixed(1)}) rotate(${at("angle").toFixed(1)}) scale(${at("size").toFixed(3)})`,
                );
        });
        if (count.current) count.current.textContent = String(lit);
    });

    return (
        <section ref={scene} data-mood="hello" className={styles.gather}>
            <div className={styles.pin}>
                {/* On top of the feathers that fly by. */}
                <div className="pointer-events-none z-10 grid justify-items-center gap-2 px-5 text-center">
                    <h2>Each sign lights a feather.</h2>
                    <p className={styles.lead}>
                        <strong ref={count} className="font-heading text-[1.5em] leading-none">
                            {feathers.length}
                        </strong>{" "}
                        of {feathers.length}
                    </p>
                </div>
                <MorTail units={units} className={styles.tail} />
            </div>
        </section>
    );
}
