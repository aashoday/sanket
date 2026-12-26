"use client";

import { cn } from "cn";
import { useEffect, useRef, useState } from "react";
import { reducedMotion } from "@/lib/motion";

type Props = {
    value: number;
    max: number;
    label: string;
    className?: string;
    /** Fill the ring from zero when it appears, and move it when the value changes. */
    animated?: boolean;
};

/** The number that the ring shows. It counts to `target` in the time that the ring moves. */
function useCount(target: number, animated: boolean): number {
    const [shown, setShown] = useState(animated ? 0 : target);
    const current = useRef(shown);
    useEffect(() => {
        const from = current.current;
        const start = performance.now();
        let frame = requestAnimationFrame(function tick(now) {
            const part = reducedMotion() ? 1 : Math.min(1, Math.max(0, now - start) / 800);
            current.current = Math.round(from + (target - from) * (1 - (1 - part) ** 3));
            setShown(current.current);
            if (part < 1) frame = requestAnimationFrame(tick);
        });
        return () => cancelAnimationFrame(frame);
    }, [target]);
    return animated ? shown : target;
}

export function ProgressRing({ value, max, label, className, animated = false }: Props) {
    const percent = max > 0 ? Math.round(Math.min(Math.max(value / max, 0), 1) * 100) : 0;
    const shown = useCount(percent, animated);
    return (
        <div
            role="progressbar"
            aria-label={label}
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            className={cn("w-16 shrink-0", className)}
        >
            <svg aria-hidden="true" viewBox="0 0 120 120" className="block fill-none">
                <circle cx="60" cy="60" r="50" strokeWidth="14" className="stroke-rail" />
                {shown > 0 && (
                    <circle
                        cx="60"
                        cy="60"
                        r="50"
                        strokeWidth="14"
                        strokeLinecap="round"
                        pathLength={100}
                        strokeDasharray={`${shown} 100`}
                        transform="rotate(-90 60 60)"
                        className="stroke-teal"
                    />
                )}
                <text
                    x="60"
                    y="69"
                    textAnchor="middle"
                    className="fill-foreground font-heading text-[28px] font-extrabold"
                >
                    {shown}%
                </text>
            </svg>
        </div>
    );
}
