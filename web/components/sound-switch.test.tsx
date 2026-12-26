// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SoundButton, SoundSwitch } from "./sound-switch";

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
