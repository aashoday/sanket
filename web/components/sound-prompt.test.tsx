// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

/** A new copy of the page, as after a reload: `lib/sound.ts` also remembers the choice itself. */
async function open() {
    cleanup();
    vi.resetModules();
    const { SoundPrompt } = await import("./sound-prompt");
    render(
        <>
            <SoundPrompt />
            <main id="main" tabIndex={-1} />
        </>,
    );
}
const card = () => screen.queryByRole("region", { name: "Turn on sound?" });

beforeEach(() => {
    pathname = "/";
    localStorage.clear();
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
});
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(navigator, "vibrate");
});

it.each([
    ["Turn on sound", "on"],
    ["Not now", "off"],
])("%s saves the answer, and the card does not come back", async (name, saved) => {
    await open();
    expect(card()).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name }));
    expect(card()).toBeNull();
    expect(document.activeElement?.id).toBe("main");
    expect(localStorage.getItem("sanket-sound")).toBe(saved);
    await open();
    expect(card()).toBeNull();
});

it("offers only vibration on a device that can vibrate", async () => {
    await open();
    expect(screen.queryByRole("button", { name: "Vibration only" })).toBeNull();
    const vibrate = vi.fn(() => true);
    Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true });
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Vibration only" }));
    // The device answers the tap, and nothing stops it.
    expect(vibrate).toHaveBeenLastCalledWith(40);
    expect(localStorage.getItem("sanket-sound")).toBe("off");
    expect(localStorage.getItem("sanket-vibration")).toBe("on");
});

it("does not ask a visitor who already used a sound switch", async () => {
    localStorage.setItem("sanket-sound", "off");
    await open();
    expect(card()).toBeNull();
});

it.each(["/learn/greetings-1", "/practice/hello", "/maintainer", "/settings"])(
    "does not ask on %s",
    async (path) => {
        pathname = path;
        await open();
        expect(card()).toBeNull();
    },
);
