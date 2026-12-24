// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { localDay } from "@/lib/progress/day";
import { createInitialState } from "@/lib/progress/state";
import { createProgressStore } from "@/lib/progress/storage";
import { ProgressSummary } from "./progress-summary";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

it("shows the saved streak and XP", () => {
    const saved = new Map<string, string>();
    vi.stubGlobal("localStorage", {
        getItem: (key: string) => saved.get(key) ?? null,
        setItem: (key: string, value: string) => void saved.set(key, value),
        removeItem: (key: string) => void saved.delete(key),
    });
    createProgressStore().save({
        ...createInitialState(),
        xp: 20,
        xpByDay: { [localDay(new Date())]: 20 },
    });
    render(<ProgressSummary />);
    expect(screen.getByText("Streak: 1 · XP: 20")).toBeDefined();
});

it("updates the streak after midnight", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 23, 23, 59));
    const saved = new Map<string, string>();
    vi.stubGlobal("localStorage", {
        getItem: (key: string) => saved.get(key) ?? null,
        setItem: (key: string, value: string) => void saved.set(key, value),
        removeItem: (key: string) => void saved.delete(key),
    });
    createProgressStore().save({
        ...createInitialState(),
        xp: 20,
        xpByDay: { "2026-12-22": 20 },
    });

    render(<ProgressSummary />);
    expect(screen.getByText("Streak: 1 · XP: 20")).toBeDefined();
    act(() => void vi.advanceTimersByTime(2 * 60 * 1000));
    expect(screen.getByText("Streak: 0 · XP: 20")).toBeDefined();
    vi.useRealTimers();
});

it("says when saved progress cannot be read", () => {
    vi.stubGlobal("localStorage", { getItem: () => "{" });
    render(<ProgressSummary />);
    expect(screen.getByText("Saved progress cannot be read")).toBeDefined();
});
