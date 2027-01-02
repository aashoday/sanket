// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setSound } from "@/lib/sound";
import { SoundButton, SoundStatus, SoundSwitch } from "./sound-switch";

/** jsdom has no sound. This stands for every part of an AudioContext, until `broken`. */
let broken = false;
const audio: unknown = new Proxy(function () {}, {
    get: (_, key) => {
        if (broken) throw new Error("no sound");
        if (key === Symbol.toPrimitive) return () => 0;
        return key === "state" ? "running" : key === "then" ? undefined : audio;
    },
    set: () => true,
    apply: () => audio,
    construct: () => audio as object,
});
beforeEach(() => void vi.stubGlobal("AudioContext", audio));

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

it("is off at first, and the header and the footer show the same choice", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    render(
        <>
            <SoundButton />
            <SoundSwitch />
        </>,
    );
    const pressed = () =>
        screen
            .getAllByRole("button", { name: "Sound" })
            .map((button) => button.getAttribute("aria-pressed"));
    expect(pressed()).toEqual(["false", "false"]);
    fireEvent.click(screen.getAllByRole("button", { name: "Sound" })[0]);
    expect(pressed()).toEqual(["true", "true"]);
    fireEvent.click(screen.getAllByRole("button", { name: "Sound" })[1]);
    expect(pressed()).toEqual(["false", "false"]);
});

it("shows Vibration only on a device that can vibrate", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const { unmount } = render(<SoundSwitch />);
    expect(screen.queryByRole("button", { name: "Vibration" })).toBeNull();
    unmount();
    Object.defineProperty(navigator, "vibrate", { value: () => true, configurable: true });
    render(<SoundSwitch />);
    expect(screen.getByRole("button", { name: "Vibration" })).toBeDefined();
});

it("says that sound waits for the first tap after a reload", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const activation = { hasBeenActive: false };
    Object.defineProperty(navigator, "userActivation", { value: activation, configurable: true });
    setSound(true);
    render(<SoundStatus />);
    expect(screen.getByRole("status").textContent).toContain("after your first tap");
    activation.hasBeenActive = true;
    fireEvent.pointerUp(window);
    expect(screen.getByRole("status").textContent).toBe("Sound is on.");
    Reflect.deleteProperty(navigator, "userActivation");
    setSound(false);
});

it("says so when the device cannot play it, and it can be turned off", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    render(
        <>
            <SoundButton />
            <SoundStatus />
        </>,
    );
    const button = screen.getByRole("button", { name: "Sound" });
    broken = true;
    fireEvent.click(button);
    expect(screen.getByRole("status").textContent).toContain("does not work on this device");
    expect(button.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(button);
    expect(localStorage.getItem("sanket-sound")).toBe("off");
    broken = false;
    fireEvent.click(button);
    expect(screen.getByRole("status").textContent).toBe("Sound is on.");
    expect(button.getAttribute("aria-pressed")).toBe("true");
    setSound(false);
});
