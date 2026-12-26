"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { NOT_LOADED, ProgressController, type ProgressSnapshot } from "@/lib/progress/controller";
import { goalRing, type GoalRing } from "@/lib/progress/goal";
import { streakLength, weekRow, type WeekDay } from "@/lib/progress/streak";
import { xpOn } from "@/lib/progress/xp";

const ProgressContext = createContext<ProgressController | null>(null);

/** Gives every screen the same progress. Use it once, around the whole site. */
export function ProgressProvider({ children }: { children: React.ReactNode }) {
    const [controller] = useState(() => new ProgressController());
    useEffect(() => controller.start(), [controller]);
    return <ProgressContext value={controller}>{children}</ProgressContext>;
}

export type Progress = ProgressSnapshot &
    Pick<ProgressController, "award" | "update" | "replace" | "reset">;

/** The progress and the actions that change it. Show no numbers until `ready` is true. */
export function useProgress(): Progress {
    const controller = useContext(ProgressContext);
    if (!controller) throw new Error("useProgress needs a ProgressProvider around it.");
    const { getSnapshot, subscribe, award, update, replace, reset } = controller;
    // A part of the page can start after the progress is loaded. Its first paint must still be the
    // one of the server.
    const snapshot = useSyncExternalStore(subscribe, getSnapshot, () => NOT_LOADED);
    return { ...snapshot, award, update, replace, reset };
}

/** Days in a row. */
export function useStreak(): number {
    const { state, today } = useProgress();
    return streakLength(state.xpByDay, today);
}

/** The ring of the daily goal. */
export function useGoalRing(): GoalRing {
    const { state, today } = useProgress();
    return goalRing(xpOn(state.xpByDay, today), state.settings.dailyGoal);
}

/** The 7 days of "This week". */
export function useWeekRow(): WeekDay[] {
    const { state, today } = useProgress();
    return weekRow(state.xpByDay, today);
}
