"use client";

import { Flame } from "lucide-react";
import { useProgress, useStreak } from "./progress-provider";

/** Days in a row and XP, for the header. */
export function ProgressSummary() {
    const { ready, state, status, persistent } = useProgress();
    const streak = useStreak();
    if (!ready) return null;
    if (status === "unreadable") return <p>Saved progress cannot be read</p>;
    if (!persistent) return <p>Progress cannot be saved</p>;
    return (
        <p className="flex items-center gap-3 whitespace-nowrap md:gap-5">
            <span className="flex items-center gap-1.5">
                <Flame aria-hidden="true" className="size-5 text-nomatch" />
                <span className="sr-only">Days in a row: </span>
                <strong>{streak}</strong>
            </span>{" "}
            <span>
                <strong>{state.xp}</strong> XP
            </span>
        </p>
    );
}
