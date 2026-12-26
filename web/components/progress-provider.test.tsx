// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Suspense } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createInitialState } from "@/lib/progress/state";
import { STORAGE_KEY } from "@/lib/progress/storage";
import {
    ProgressProvider,
    useGoalRing,
    useProgress,
    useStreak,
    useWeekRow,
} from "./progress-provider";

let saved: Map<string, string>;

beforeEach(() => {
    saved = new Map();
    vi.stubGlobal("localStorage", {
        getItem: (key: string) => saved.get(key) ?? null,
        setItem: (key: string, value: string) => void saved.set(key, value),
        removeItem: (key: string) => void saved.delete(key),
    });
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

function Screen() {
    const { ready, state, award, reset } = useProgress();
    const days = useStreak();
    const { percent } = useGoalRing();
    const today = useWeekRow().find((day) => day.mark === "ring");
    return (
        <>
            <p>{ready ? `${state.xp} XP, ${days} days, ${percent}%, ${today?.xp} today` : "…"}</p>
            <button onClick={() => award({ type: "practice", sign: "red", outcome: "looks_like" })}>
                Practise
            </button>
            <button onClick={reset}>Delete</button>
        </>
    );
}

const page = (
    <ProgressProvider>
        <Screen />
    </ProgressProvider>
);
const text = () => screen.getByText(/XP|…/).textContent;

it("has no numbers on the server", () => {
    expect(renderToString(page)).toContain("<p>…</p>");
});

it("has the same first paint as the server, also when a part of the page starts late", async () => {
    // Next.js puts the page in Suspense, so it starts after the provider loaded the progress.
    const late = (
        <ProgressProvider>
            <Suspense>
                <Screen />
            </Suspense>
        </ProgressProvider>
    );
    const container = document.createElement("div");
    document.body.append(container);
    container.innerHTML = renderToString(late);
    const onRecoverableError = vi.fn();
    await act(async () => void render(late, { container, hydrate: true, onRecoverableError }));
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(text()).toContain("0 XP");
});

it("lets a screen read and change the progress", () => {
    render(page);
    expect(text()).toBe("0 XP, 0 days, 0%, 0 today");
    fireEvent.click(screen.getByText("Practise"));
    expect(text()).toBe("5 XP, 1 days, 16%, 5 today");
    fireEvent.click(screen.getByText("Delete"));
    expect(text()).toBe("0 XP, 0 days, 0%, 0 today");
    expect(saved.size).toBe(0);
});

it("shows what another tab saved", () => {
    render(page);
    saved.set(
        STORAGE_KEY,
        JSON.stringify({ ...createInitialState(), xp: 7, xpByDay: { "2026-12-01": 7 } }),
    );
    act(() => void window.dispatchEvent(new Event("storage")));
    expect(text()).toContain("7 XP");
});

it("starts a new day when the tab is shown again", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 26, 22));
    render(page);
    fireEvent.click(screen.getByText("Practise"));
    vi.setSystemTime(new Date(2026, 11, 28, 9));
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(text()).toBe("5 XP, 0 days, 0%, 0 today");
});
