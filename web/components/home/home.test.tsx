// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { COURSE_UNITS } from "@/lib/course-outline";
import { fakeLoader } from "../avatar/testing";
import { Follow } from "./follow";
import { Gather } from "./gather";
import { clipAt, Hand } from "./hand";
import { Quiz } from "./quiz";
import { part, soft } from "./scroll";

const playCue = vi.hoisted(() => vi.fn());
vi.mock("@/lib/sound", async (original) => ({
    ...(await original<typeof import("@/lib/sound")>()),
    playCue,
}));

/** How far the learner is in the scene on the page, from 0 to 1. jsdom has no layout. */
let progress = 0;
const HEIGHT = 5000;
let motion = true;
/** What the watchers of the screen wait for. */
let come: (() => void)[] = [];

beforeEach(() => {
    progress = 0;
    motion = true;
    come = [];
    playCue.mockClear();
    vi.stubGlobal("matchMedia", () => ({
        matches: !motion,
        addEventListener() {},
        removeEventListener() {},
    }));
    vi.stubGlobal(
        "IntersectionObserver",
        class {
            constructor(tell: (entries: { isIntersecting: boolean }[]) => void) {
                come.push(() => tell([{ isIntersecting: true }]));
            }
            observe() {}
            disconnect() {}
        },
    );
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
        () => ({ top: -progress * (HEIGHT - innerHeight), bottom: 0, height: HEIGHT }) as DOMRect,
    );
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

function scrollTo(next: number) {
    progress = next;
    act(() => void window.dispatchEvent(new Event("scroll")));
}

it("goes from 0 to 1 between two moments, and no further", () => {
    expect([0, 2, 3, 4, 9].map((x) => part(2, 4, x))).toEqual([0, 0, 0.5, 1, 1]);
    expect([0, 0.5, 1].map(soft)).toEqual([0, 0.5, 1]);
    for (let p = 0; p <= 1; p += 0.01) {
        expect(clipAt(p)).toBeGreaterThanOrEqual(0);
        expect(clipAt(p)).toBeLessThanOrEqual(1);
    }
});

it("gathers the feathers one after the other, until the tail is complete", () => {
    const { container } = render(<Gather units={COURSE_UNITS} />);
    const count = () => container.querySelector("section strong")!.textContent;
    const last = container.querySelector('[data-feather="39"]')!;
    expect(count()).toBe("0");
    const far = last.getAttribute("transform");
    scrollTo(0.4);
    expect(Number(count())).toBeGreaterThan(5);
    expect(Number(count())).toBeLessThan(40);
    scrollTo(1);
    expect(count()).toBe("40");
    expect(last.getAttribute("transform")).not.toBe(far);
});

it("shows the complete tail at once with reduced motion", () => {
    motion = false;
    const { container } = render(<Gather units={COURSE_UNITS} />);
    expect(container.querySelector("section strong")!.textContent).toBe("40");
});

it("loads Noor only when she is near, and moves her hand with the scroll", async () => {
    const { open, scenes, shown } = fakeLoader();
    const page = render(<Hand model="/noor.glb" clip="/hello.glb" open={open} />);
    expect(open).not.toHaveBeenCalled();
    await act(async () => come.forEach((now) => now()));
    expect(open).toHaveBeenCalledOnce();
    expect(scenes[0].options).toMatchObject({ clip: "/hello.glb", background: null });
    scrollTo(0.3);
    const before = shown();
    scrollTo(0.5);
    expect(shown()).toBeGreaterThan(before);
    page.unmount();
    expect(scenes[0].dispose).toHaveBeenCalledOnce();
});

it.each([
    ["there is no avatar", null, false],
    ["the avatar does not load", "/noor.glb", true],
])("shows a picture of Noor when %s", async (_why, model, asked) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const open = vi.fn(() => Promise.reject(new Error("no")));
    render(<Hand model={model} clip="/hello.glb" open={open} />);
    await act(async () => come.forEach((now) => now()));
    expect(open).toHaveBeenCalledTimes(asked ? 1 : 0);
    expect(screen.getByRole("img", { name: "Noor signs “Hello”" }).tagName).toBe("IMG");
});

it("scrolls to the link about Practice when the keyboard reaches it", () => {
    vi.stubGlobal("requestAnimationFrame", (draw: () => void) => draw());
    const go = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    render(<Hand model={null} clip={null} />);
    const link = screen.getByRole("link", { name: "Practise “Hello”" });
    act(() => link.focus());
    expect(go).toHaveBeenCalledOnce();
    act(() => link.blur());
    scrollTo(0.9);
    act(() => link.focus());
    expect(go).toHaveBeenCalledOnce();
});

it("answers the question in words and with a sound, and lets the learner try again", () => {
    render(<Quiz model={null} clip={null} />);
    const says = () => screen.getByRole("status").textContent;
    fireEvent.click(screen.getByRole("button", { name: "Pleased" }));
    expect(says()).toBe("Not “Pleased”. Try again.");
    expect(playCue).toHaveBeenLastCalledWith("not-this-time");
    fireEvent.click(screen.getByRole("button", { name: "Thank you" }));
    expect(says()).toBe("Yes, that is “Thank you”.");
    expect(playCue).toHaveBeenLastCalledWith("right", 3);
    // The picture must not tell the answer.
    expect(screen.getByRole("img").getAttribute("alt")).toBe("Ayaan makes a sign");
});

it("keeps Mor and his button away while the header is there", () => {
    const { container } = render(
        <div data-story>
            <Follow />
            <section data-mood="wave" />
            <section data-mood="think" />
            <section data-mood="cheer" />
        </div>,
    );
    expect(container.querySelector("[data-shown]")!.getAttribute("data-shown")).toBe("false");
});
