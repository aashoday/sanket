// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";

import { STORAGE_KEY } from "@/lib/progress/storage";
import { ProgressProvider, useProgress, type Progress } from "../progress-provider";
import { SignClip } from "./sign-clip";
import { browser, DURATION, fakeLoader, run } from "./testing";

let progress: Progress;
const save = vi.fn();

beforeEach(() => {
    const saved = new Map<string, string>();
    save.mockReset();
    vi.stubGlobal("localStorage", {
        getItem: (key: string) => saved.get(key) ?? null,
        setItem: (key: string, value: string) => {
            if (key === STORAGE_KEY) save();
            saved.set(key, value);
        },
        removeItem: (key: string) => void saved.delete(key),
    });
});

function Watch() {
    const now = useProgress();
    // The tests read it after each step.
    // eslint-disable-next-line react-hooks/globals
    progress = now;
    return null;
}

const page = (slug: string, open: ReturnType<typeof fakeLoader>["open"]) => (
    <ProgressProvider>
        <Watch />
        <main>
            <SignClip
                slug={slug}
                label="The avatar signs a word"
                model="/noor.glb"
                clip={slug === "no-clip" ? null : `/${slug}.glb`}
                open={open}
            />
        </main>
    </ProgressProvider>
);

async function show(slug = "hello") {
    const loader = fakeLoader();
    const view = render(page(slug, loader.open));
    await act(async () => {});
    const change = async (next: string) => {
        view.rerender(page(next, loader.open));
        await act(async () => {});
    };
    return { ...loader, change };
}

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const press = (name: string | RegExp) => fireEvent.click(button(name));
const pressed = (name: string) => button(name).getAttribute("aria-pressed");
const counters = () => progress.state.counters;
/** Long enough for the clip to end. */
const FULL = DURATION + 0.3;

it("has 4 buttons with names, and says which ones are on", async () => {
    await show();
    expect(screen.getByRole("group", { name: "Avatar controls" })).toBeTruthy();
    expect(screen.getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual([
        "Replay",
        null,
        "0.5× speed",
        "Front view. Change to side view",
    ]);
    expect([pressed("Repeat"), pressed("0.5× speed")]).toEqual(["false", "false"]);
    press("Repeat");
    press("0.5× speed");
    expect([pressed("Repeat"), pressed("0.5× speed")]).toEqual(["true", "true"]);
    expect((await axe(document.body)).violations).toEqual([]);
});

it("plays the clip again with Replay", async () => {
    const { shown } = await show();
    run(FULL);
    expect(shown()).toBe(DURATION);
    press("Replay");
    run(0.4);
    expect(shown()).toBeLessThan(DURATION);
});

it("repeats until the learner turns it off", async () => {
    const { shown } = await show();
    run(FULL);
    press("Repeat");
    run(5);
    expect(browser.frames.size).toBe(1);
    press("Repeat");
    run(3);
    expect(shown()).toBe(DURATION);
    expect(browser.frames.size).toBe(0);
});

it("goes from Front to Side to Signer view and back", async () => {
    const { scenes } = await show();
    for (const [name, view] of [
        ["Side view. Change to signer view", "side"],
        ["Signer view. Change to front view", "signer"],
        ["Front view. Change to side view", "front"],
    ]) {
        press(/view\. Change to/);
        expect(button(name)).toBeTruthy();
        expect(scenes[0].setView).toHaveBeenLastCalledWith(view);
    }
});

it.each(["0.5× speed", /view\. Change to/])(
    "plays again when %s is pressed after the end",
    async (name) => {
        const { shown } = await show();
        run(FULL);
        press(name);
        run(0.3);
        expect(shown()).toBeLessThan(DURATION);
    },
);

it("counts a full play at half speed, and each repeat", async () => {
    await show();
    run(FULL);
    expect(counters()).toEqual({ halfSpeedWatches: {}, viewsSeen: { hello: ["front"] } });
    press("0.5× speed");
    run(DURATION);
    expect(counters().halfSpeedWatches).toEqual({});
    run(DURATION + 0.3);
    expect(counters().halfSpeedWatches).toEqual({ hello: 1 });
    press("Repeat");
    run(5.5);
    expect(counters().halfSpeedWatches).toEqual({ hello: 3 });
});

it("does not count a play with a change of speed in it", async () => {
    await show();
    run(0.5);
    press("0.5× speed");
    run(2);
    expect(counters().halfSpeedWatches).toEqual({});
    press("Replay");
    run(1);
    press("0.5× speed");
    run(2);
    expect(counters().halfSpeedWatches).toEqual({});
});

it("counts the next play after a change in the rest between two repeats", async () => {
    const { shown } = await show();
    press("Repeat");
    // The clip has ended, and the next repeat has not started.
    run(DURATION + 0.3);
    expect(shown()).toBeGreaterThan(DURATION);
    press(/view\. Change to/);
    press("0.5× speed");
    run(2 * DURATION + 1);
    expect(counters()).toEqual({
        halfSpeedWatches: { hello: 1 },
        viewsSeen: { hello: ["front", "side"] },
    });
    // The third play is on its way, so this change is too late for it.
    press(/view\. Change to/);
    run(2 * DURATION);
    expect(counters().viewsSeen).toEqual({ hello: ["front", "side"] });
});

it("counts a view only after a full play in it", async () => {
    await show();
    run(0.5);
    press(/view\. Change to/);
    run(FULL);
    expect(counters().viewsSeen).toEqual({});
    press("Replay");
    run(FULL);
    expect(counters().viewsSeen).toEqual({ hello: ["side"] });
    press(/view\. Change to/);
    run(FULL);
    press(/view\. Change to/);
    run(FULL);
    expect(counters().viewsSeen).toEqual({ hello: ["side", "signer", "front"] });
    expect(progress.state.badges).toHaveProperty("every-angle");
});

it("keeps the counts of two signs apart, and the choices of the learner", async () => {
    const { change } = await show("hello");
    press("0.5× speed");
    press("Replay");
    run(2 * DURATION + 0.3);
    await change("red");
    expect(pressed("0.5× speed")).toBe("true");
    run(2 * DURATION + 0.3);
    expect(counters()).toEqual({
        halfSpeedWatches: { hello: 1, red: 1 },
        viewsSeen: { hello: ["front"], red: ["front"] },
    });
});

it("does not save the progress again for a repeat that adds nothing", async () => {
    await show();
    press("Repeat");
    run(FULL);
    expect(save).toHaveBeenCalledTimes(1);
    run(6);
    expect(save).toHaveBeenCalledTimes(1);
});

it("waits for the learner with reduced motion, then counts from the start", async () => {
    browser.reduced = true;
    const { shown } = await show();
    press("0.5× speed");
    press(/view\. Change to/);
    run(1);
    expect(shown()).toBe(0);
    press("Play");
    run(2 * DURATION + 0.3);
    expect(counters()).toEqual({ halfSpeedWatches: { hello: 1 }, viewsSeen: { hello: ["side"] } });
});

it("shows only the message when there is no clip", async () => {
    await show("no-clip");
    expect(screen.getByRole("alert").textContent).toContain("not ready yet");
    expect(screen.queryByRole("group")).toBeNull();
});

it("tells the exercise when the clip did not load, and when it loads again", async () => {
    const { open } = fakeLoader();
    open.mockRejectedValueOnce(new Error("404"));
    const onStatus = vi.fn();
    render(
        <ProgressProvider>
            <SignClip
                slug="hello"
                label="The avatar signs a word"
                model="/noor.glb"
                clip="/hello.glb"
                open={open}
                onStatus={onStatus}
            />
        </ProgressProvider>,
    );
    await act(async () => {});
    // It says "loading" first, so an exercise waits before it lets the learner check.
    expect(onStatus).toHaveBeenNthCalledWith(1, "loading");
    expect(onStatus).toHaveBeenLastCalledWith("error");
    press("Try again");
    await act(async () => {});
    expect(onStatus).not.toHaveBeenLastCalledWith("error");
    expect(onStatus).toHaveBeenCalledWith("loading");
});
