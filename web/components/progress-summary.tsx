"use client";

import { useSyncExternalStore } from "react";
import { localDay } from "@/lib/progress/day";
import { createProgressStore } from "@/lib/progress/storage";
import { streakLength } from "@/lib/progress/streak";

/** Re-reads when another tab changes the saved progress. */
function subscribe(onChange: () => void) {
    window.addEventListener("storage", onChange);
    return () => window.removeEventListener("storage", onChange);
}

/** A string, so that React sees the same value until the progress changes. */
function getSnapshot(): string | null {
    const { state, status } = createProgressStore().load();
    if (status === "unreadable" || status === "unavailable") return null;
    return `Streak: ${streakLength(state.xpByDay, localDay(new Date()))} · XP: ${state.xp}`;
}

export function ProgressSummary() {
    const summary = useSyncExternalStore(subscribe, getSnapshot, () => null);
    return summary ? <p className="ml-auto self-center">{summary}</p> : null;
}
