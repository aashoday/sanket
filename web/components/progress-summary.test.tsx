// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { localDay } from "@/lib/progress/day";
import { createInitialState } from "@/lib/progress/state";
import { createProgressStore } from "@/lib/progress/storage";
import { ProgressProvider } from "./progress-provider";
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
    render(<ProgressSummary />, { wrapper: ProgressProvider });
    expect(document.body.textContent).toBe("Days in a row: 1 20 XP");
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

    render(<ProgressSummary />, { wrapper: ProgressProvider });
    expect(document.body.textContent).toBe("Days in a row: 1 20 XP");
    act(() => void vi.advanceTimersByTime(2 * 60 * 1000));
    expect(document.body.textContent).toBe("Days in a row: 0 20 XP");
    vi.useRealTimers();
});

it("shows no zeros to a new visitor", () => {
    vi.stubGlobal("localStorage", { getItem: () => null });
    render(<ProgressSummary />, { wrapper: ProgressProvider });
    expect(document.body.textContent).toBe("");
});

it("says when saved progress cannot be read", () => {
    vi.stubGlobal("localStorage", { getItem: () => "{" });
    render(<ProgressSummary />, { wrapper: ProgressProvider });
    expect(screen.getByText("Saved progress cannot be read")).toBeDefined();
});
