// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";

import type { AvatarScene, SceneOptions } from "@/lib/avatar/scene";
import { AvatarPlayer, type AvatarPlayerHandle } from "./avatar-player";

const DURATION = 1;
let now: number;
let frames: Map<number, FrameRequestCallback>;
let reduced: boolean;
let hidden: boolean;

beforeEach(() => {
    now = 0;
    frames = new Map();
    reduced = false;
    hidden = false;
    let id = 0;
    vi.stubGlobal("requestAnimationFrame", (frame: FrameRequestCallback) => {
        frames.set(++id, frame);
        return id;
    });
    vi.stubGlobal("cancelAnimationFrame", (frame: number) => frames.delete(frame));
    vi.stubGlobal("matchMedia", () => ({ matches: reduced }));
    vi.spyOn(document, "hidden", "get").mockImplementation(() => hidden);
    vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

/** Lets the browser draw for `seconds`, 10 frames a second. */
function run(seconds: number) {
    for (let i = 0; i < Math.round(seconds * 10); i++) {
        now += 100;
        const due = [...frames.values()];
        frames.clear();
        act(() => due.forEach((frame) => frame(now)));
    }
}

type Fake = ReturnType<typeof vi.fn>;

/** A loader that needs no 3D. `scenes` holds what it opened. */
function fakeLoader() {
    const scenes: (AvatarScene & { options: SceneOptions; show: Fake; dispose: Fake })[] = [];
    const open = vi.fn(async (options: SceneOptions) => {
        const scene = {
            options,
            duration: DURATION,
            show: vi.fn(),
            setView: vi.fn(),
            dispose: vi.fn(),
        };
        scenes.push(scene);
        return scene;
    });
    const shown = () => scenes.at(-1)!.show.mock.lastCall![0] as number;
    return { open, scenes, shown };
}

const files = { label: "The sign for Hello", model: "/noor.glb", clip: "/hello.glb" };
const show = async (player: React.ReactElement) => {
    const page = render(player);
    await act(async () => {});
    return page;
};

it("says that it loads, then plays the clip once", async () => {
    const { open, shown } = fakeLoader();
    const onEnd = vi.fn();
    const onStatus = vi.fn();
    render(<AvatarPlayer {...files} open={open} onEnd={onEnd} onStatus={onStatus} />);
    expect(screen.getByRole("status").textContent).toBe("Loading the avatar…");
    await act(async () => {});
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByRole("img", { name: files.label })).toBeTruthy();
    run(0.6);
    expect(shown()).toBeCloseTo(0.5);
    run(2);
    expect(shown()).toBe(DURATION);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onStatus.mock.calls.flat()).toEqual(["loading", "playing", "ended"]);
    expect(frames.size).toBe(0);
});

it("repeats, and says when each play ends", async () => {
    const { open } = fakeLoader();
    const onEnd = vi.fn();
    await show(<AvatarPlayer {...files} open={open} onEnd={onEnd} loop />);
    run(3.5);
    expect(onEnd).toHaveBeenCalledTimes(2);
});

it("plays at half speed", async () => {
    const { open, shown } = fakeLoader();
    await show(<AvatarPlayer {...files} open={open} speed={0.5} />);
    run(1.1);
    expect(shown()).toBeCloseTo(0.5);
});

it("pauses, goes on, and starts again from the ref", async () => {
    const { open, shown } = fakeLoader();
    const player = createRef<AvatarPlayerHandle>();
    await show(<AvatarPlayer {...files} open={open} ref={player} />);
    run(0.5);
    act(() => player.current!.pause());
    run(1);
    expect(shown()).toBeCloseTo(0.4);
    act(() => player.current!.play());
    run(0.3);
    expect(shown()).toBeCloseTo(0.6);
    act(() => player.current!.restart());
    run(0.2);
    expect(shown()).toBeLessThan(0.4);
});

it.each(["restart", "play"] as const)("can %s from onEnd", async (action) => {
    const { open, shown } = fakeLoader();
    const player = createRef<AvatarPlayerHandle>();
    const onStatus = vi.fn();
    const onEnd = vi.fn(() => {
        if (onEnd.mock.calls.length === 1) player.current![action]();
    });
    await show(
        <AvatarPlayer {...files} open={open} ref={player} onEnd={onEnd} onStatus={onStatus} />,
    );
    run(1.5);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(shown()).toBeGreaterThan(0);
    expect(shown()).toBeLessThan(DURATION);
    expect(onStatus).toHaveBeenLastCalledWith("playing");
    run(1.5);
    expect(onEnd).toHaveBeenCalledTimes(2);
    expect(onStatus).toHaveBeenLastCalledWith("ended");
});

it("does not start by itself when the learner paused it while it loaded", async () => {
    const { open, shown } = fakeLoader();
    const player = createRef<AvatarPlayerHandle>();
    render(<AvatarPlayer {...files} open={open} ref={player} />);
    act(() => player.current!.pause());
    await act(async () => {});
    run(0.5);
    expect(shown()).toBe(0);
    expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
});

it("changes the view and keeps the same scene and time", async () => {
    const { open, scenes, shown } = fakeLoader();
    const page = await show(<AvatarPlayer {...files} open={open} />);
    run(0.5);
    const before = shown();
    page.rerender(<AvatarPlayer {...files} open={open} view="signer" />);
    expect(scenes[0].setView).toHaveBeenLastCalledWith("signer");
    expect(shown()).toBeCloseTo(before);
    expect(open).toHaveBeenCalledTimes(1);
});

it("stops while the tab is hidden, and does not jump when it comes back", async () => {
    const { open, shown } = fakeLoader();
    await show(<AvatarPlayer {...files} open={open} />);
    run(0.4);
    const before = shown();
    const change = (value: boolean) => {
        hidden = value;
        act(() => void document.dispatchEvent(new Event("visibilitychange")));
    };
    change(true);
    expect(frames.size).toBe(0);
    now += 60_000;
    change(false);
    run(0.1);
    expect(shown()).toBeCloseTo(before);
    run(0.2);
    expect(shown()).toBeCloseTo(before + 0.2);
});

it("waits for the Play button when the learner chose reduced motion", async () => {
    reduced = true;
    const { open, shown } = fakeLoader();
    await show(<AvatarPlayer {...files} open={open} />);
    run(1);
    expect(shown()).toBe(0);
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(document.activeElement).toBe(screen.getByRole("img"));
    run(0.4);
    expect(shown()).toBeGreaterThan(0);
});

it.each([
    ["the sign has no clip", { ...files, clip: null }],
    ["the site has no avatar files", { ...files, model: null }],
])("says that the animation is not ready when %s", async (_name, props) => {
    const { open } = fakeLoader();
    await show(<AvatarPlayer {...props} open={open} />);
    expect(screen.getByRole("alert").textContent).toContain("not ready yet");
    expect(screen.queryByRole("button")).toBeNull();
    expect(open).not.toHaveBeenCalled();
});

it("says that the browser cannot show 3D", async () => {
    const error = Object.assign(new Error("no context"), { reason: "no-webgl" });
    await show(<AvatarPlayer {...files} open={() => Promise.reject(error)} />);
    expect(screen.getByRole("alert").textContent).toContain("cannot show the 3D avatar");
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
});

it("can try again after a file did not load", async () => {
    const { open } = fakeLoader();
    open.mockRejectedValueOnce(new Error("404"));
    await show(<AvatarPlayer {...files} open={open} />);
    expect(screen.getByRole("alert").textContent).toContain("did not load");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await act(async () => {});
    expect(screen.queryByRole("alert")).toBeNull();
    expect(open).toHaveBeenCalledTimes(2);
});

it("says it when the browser takes the 3D away", async () => {
    const { open, scenes } = fakeLoader();
    await show(<AvatarPlayer {...files} open={open} />);
    act(() => scenes[0].options.onLost());
    expect(screen.getByRole("alert").textContent).toContain("did not load");
});

it("closes the old scene when the sign changes and when it leaves the page", async () => {
    const { open, scenes } = fakeLoader();
    const page = await show(<AvatarPlayer {...files} open={open} />);
    page.rerender(<AvatarPlayer {...files} clip="/pleased.glb" open={open} />);
    await act(async () => {});
    expect(scenes.map((scene) => scene.dispose.mock.calls.length)).toEqual([1, 0]);
    page.unmount();
    expect(scenes[1].dispose).toHaveBeenCalledTimes(1);
});

it("closes a scene that opens after the player left the page", async () => {
    const { open, scenes } = fakeLoader();
    render(<AvatarPlayer {...files} open={open} />).unmount();
    await act(async () => {});
    expect(scenes[0].options.signal.aborted).toBe(true);
    expect(scenes[0].dispose).toHaveBeenCalledTimes(1);
});

it("has no accessibility errors, with a clip and with an error", async () => {
    reduced = true;
    const { open } = fakeLoader();
    await show(
        <main>
            <AvatarPlayer {...files} open={open} />
            <AvatarPlayer {...files} clip={null} open={open} />
        </main>,
    );
    expect((await axe(document.body)).violations).toEqual([]);
});
