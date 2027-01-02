import { act, cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

import type { AvatarScene, SceneOptions } from "@/lib/avatar/scene";

/** A browser with its own clock and a loader without 3D, for the tests of the avatar. */

/** The length of every fake clip, in seconds. */
export const DURATION = 1;

export const browser = {
    now: 0,
    frames: new Map<number, FrameRequestCallback>(),
    /** The learner chose reduced motion. */
    reduced: false,
    /** The tab is hidden. */
    hidden: false,
};

beforeEach(() => {
    Object.assign(browser, { now: 0, frames: new Map(), reduced: false, hidden: false });
    let id = 0;
    vi.stubGlobal("requestAnimationFrame", (frame: FrameRequestCallback) => {
        browser.frames.set(++id, frame);
        return id;
    });
    vi.stubGlobal("cancelAnimationFrame", (frame: number) => browser.frames.delete(frame));
    vi.stubGlobal("matchMedia", () => ({ matches: browser.reduced }));
    vi.spyOn(document, "hidden", "get").mockImplementation(() => browser.hidden);
    vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

/** Lets the browser draw for `seconds`, 10 frames a second. */
export function run(seconds: number) {
    for (let i = 0; i < Math.round(seconds * 10); i++) {
        browser.now += 100;
        const due = [...browser.frames.values()];
        browser.frames.clear();
        act(() => due.forEach((frame) => frame(browser.now)));
    }
}

type Fake = ReturnType<typeof vi.fn>;

/** A loader that needs no 3D. `scenes` holds what it opened. */
export function fakeLoader() {
    const scenes: (AvatarScene & {
        options: SceneOptions;
        show: Fake;
        setView: Fake;
        dispose: Fake;
    })[] = [];
    const open = vi.fn(async (options: SceneOptions) => {
        const scene = {
            options,
            duration: DURATION,
            show: vi.fn(),
            setView: vi.fn(),
            points: vi.fn(() => new Map()),
            dispose: vi.fn(),
        };
        scenes.push(scene);
        return scene;
    });
    const shown = () => scenes.at(-1)!.show.mock.lastCall![0] as number;
    return { open, scenes, shown };
}
