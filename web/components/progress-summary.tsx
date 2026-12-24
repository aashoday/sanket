"use client";

import { useSyncExternalStore } from "react";
import { localDay } from "@/lib/progress/day";
import { createProgressStore } from "@/lib/progress/storage";
import { streakLength } from "@/lib/progress/streak";

/** Re-reads on a save in another tab, at local midnight, and when the tab is shown again. */
function subscribe(onChange: () => void) {
    let timer: ReturnType<typeof setTimeout>;
    const waitForMidnight = () => {
        const midnight = new Date();
        midnight.setHours(24, 0, 0, 0);
        timer = setTimeout(() => {
            onChange();
            waitForMidnight();
        }, midnight.getTime() - Date.now());
    };
    waitForMidnight();
    window.addEventListener("storage", onChange);
    document.addEventListener("visibilitychange", onChange);
    return () => {
        clearTimeout(timer);
        window.removeEventListener("storage", onChange);
        document.removeEventListener("visibilitychange", onChange);
    };
}

/** A string, so that React sees the same value until the progress changes. */
function getSnapshot(): string {
    const store = createProgressStore();
    const { state, status } = store.load();
    if (status === "unreadable") return "Saved progress cannot be read";
    if (status === "unavailable" || !store.persistent) return "Progress cannot be saved";
    return `Streak: ${streakLength(state.xpByDay, localDay(new Date()))} · XP: ${state.xp}`;
}

export function ProgressSummary() {
    const summary = useSyncExternalStore(subscribe, getSnapshot, () => null);
    return summary ? <p className="ml-auto self-center">{summary}</p> : null;
}
