"use client";

import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";

export type FpsReading = { now: number; average: number; lowest: number; seconds: number };

const WARM_UP_SECONDS = 3;

/** Counts frames inside the Canvas and reports once each second, after a warm-up. */
export function Fps({ onReading }: { onReading: (reading: FpsReading) => void }) {
    const count = useRef({
        frames: 0,
        time: 0,
        warmUp: 0,
        frameTotal: 0,
        timeTotal: 0,
        lowest: Infinity,
    });
    const wasHidden = useRef(false);

    useEffect(() => {
        const mark = () => {
            wasHidden.current = true;
        };
        document.addEventListener("visibilitychange", mark);
        return () => document.removeEventListener("visibilitychange", mark);
    }, []);

    useFrame((_, delta) => {
        const c = count.current;
        if (wasHidden.current) {
            // Drop the hidden time. A long frame in a visible tab still counts.
            wasHidden.current = false;
            c.frames = 0;
            c.time = 0;
            return;
        }
        c.frames += 1;
        c.time += delta;
        if (c.time < 1) return;
        const { frames, time } = c;
        const now = frames / time;
        c.frames = 0;
        c.time = 0;
        if (c.warmUp < WARM_UP_SECONDS) {
            c.warmUp += 1;
            return;
        }
        c.frameTotal += frames;
        c.timeTotal += time;
        c.lowest = Math.min(c.lowest, now);
        onReading({
            now,
            average: c.frameTotal / c.timeTotal,
            lowest: c.lowest,
            seconds: Math.round(c.timeTotal),
        });
    });

    return null;
}
