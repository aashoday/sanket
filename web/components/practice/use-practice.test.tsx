// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import type { PracticeOutcome } from "@/lib/progress/state";
import { ProgressProvider, useProgress } from "../progress-provider";
import { usePractice } from "./use-practice";

/** What usePractice gave the controller: `onResult` saves the result. */
const given = vi.hoisted(() => ({
    onResult: null as null | ((outcome: PracticeOutcome) => number),
}));

// The same objects each time: React reads them as stores.
const ASKING = { status: "asking" };
const CAMERA = { step: "camera", handsHidden: false };

vi.mock("@/lib/capture/use-capture", () => ({
    createBrowserCapture: () => ({
        controller: { getState: () => ASKING, subscribe: () => () => {} },
        setVideo: () => {},
    }),
}));
vi.mock("@/lib/practice/controller", () => ({
    PracticeController: class {
        constructor(deps: { onResult: (outcome: PracticeOutcome) => number }) {
            given.onResult = deps.onResult;
        }
        getState = () => CAMERA;
        subscribe = () => () => {};
        connect = () => () => {};
    },
}));
vi.mock("./checker-provider", () => ({ useChecker: () => ({}) }));

beforeEach(() => {
    const saved = new Map<string, string>();
    vi.stubGlobal("localStorage", {
        getItem: (key: string) => saved.get(key) ?? null,
        setItem: (key: string, value: string) => void saved.set(key, value),
        removeItem: (key: string) => void saved.delete(key),
    });
});

const HELLO = { slug: "hello", includeClass: "48. Hello" };

function run(options?: { save?: boolean }) {
    const { result } = renderHook(
        () => {
            usePractice(HELLO, options);
            return useProgress();
        },
        { wrapper: ProgressProvider },
    );
    let earned = -1;
    act(() => {
        earned = given.onResult!("looks_like");
    });
    return { earned, state: result.current.state };
}

it("saves a Practice result and gives its XP", () => {
    const { earned, state } = run();
    expect(earned).toBeGreaterThan(0);
    expect(state.practice.hello?.outcome).toBe("looks_like");
    expect(state.xp).toBe(earned);
});

it("saves nothing with save: false, because a lesson gives its own XP", () => {
    const { earned, state } = run({ save: false });
    expect(earned).toBe(0);
    expect(state.practice).toEqual({});
    expect(state.xp).toBe(0);
});
