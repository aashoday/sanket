"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";

export type FpsReading = { now: number; average: number; lowest: number; seconds: number };

const WARM_UP_SECONDS = 3;

/** Counts frames inside the Canvas and reports once each second, after a warm-up. */
export function Fps({ onReading }: { onReading: (reading: FpsReading) => void }) {
    const count = useRef({ frames: 0, time: 0, warmUp: 0, total: 0, seconds: 0, lowest: Infinity });

    useFrame((_, delta) => {
        const c = count.current;
        if (delta > 0.5) return; // The tab was hidden.
        c.frames += 1;
        c.time += delta;
        if (c.time < 1) return;
        const now = c.frames / c.time;
        c.frames = 0;
        c.time = 0;
        if (c.warmUp < WARM_UP_SECONDS) {
            c.warmUp += 1;
            return;
        }
        c.total += now;
        c.seconds += 1;
        c.lowest = Math.min(c.lowest, now);
        onReading({ now, average: c.total / c.seconds, lowest: c.lowest, seconds: c.seconds });
    });

    return null;
}
