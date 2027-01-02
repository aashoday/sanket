// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ThemeSwitch } from "@/components/ui/theme-switch";

const device = Object.assign(new EventTarget(), { matches: false });
beforeEach(() => {
    device.matches = false;
    localStorage.clear();
    delete document.documentElement.dataset.theme;
    vi.stubGlobal("matchMedia", () => device);
});
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});
const pressed = () =>
    screen
        .getAllByRole("button")
        .filter((button) => button.getAttribute("aria-pressed") === "true")
        .map((button) => button.textContent);

it("has two choices, and the server presses none", () => {
    const html = renderToStaticMarkup(<ThemeSwitch />);
    expect(html.match(/<button/g)).toHaveLength(2);
    expect(html).not.toContain('aria-pressed="true"');
});

it("follows the device until the learner picks a theme", () => {
    render(<ThemeSwitch />);
    expect(pressed()).toEqual(["Light"]);
    const change = (dark: boolean) => {
        device.matches = dark;
        act(() => void device.dispatchEvent(new Event("change")));
    };
    change(true);
    expect(pressed()).toEqual(["Dark"]);
    fireEvent.click(screen.getByRole("button", { name: "Dark" }));
    change(false);
    expect(pressed()).toEqual(["Dark"]);
    expect(localStorage.getItem("sanket-theme")).toBe("dark");
});

it("follows the device for a learner who saved System before", () => {
    localStorage.setItem("sanket-theme", "system");
    device.matches = true;
    render(<ThemeSwitch />);
    expect(pressed()).toEqual(["Dark"]);
});
