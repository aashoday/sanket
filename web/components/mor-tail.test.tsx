// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { FIRST_SIGNS } from "@/lib/first-signs";
import { MorTail } from "./mor-tail";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const feathers = () => screen.getByRole("img").querySelectorAll("use");

it("has one feather for each sign", () => {
    render(<MorTail />);
    expect(feathers()).toHaveLength(40);
});

it("shows the word of the feather you tap", () => {
    render(<MorTail />);
    // The first unit is drawn last, on top of the others.
    fireEvent.pointerDown(feathers()[39]);
    expect(screen.getByRole("status").textContent).toBe("HelloGreetings");
});

it("shows another sign each time you press Mor", () => {
    render(<MorTail />);
    const words = FIRST_SIGNS.flatMap(({ unit, signs }) => signs.map((word) => word + unit));
    let previous = "";
    for (let i = 0; i < 5; i++) {
        fireEvent.click(screen.getByRole("button", { name: "Show me a sign" }));
        const shown = screen.getByRole("status").textContent ?? "";
        expect(words).toContain(shown);
        expect(shown).not.toBe(previous);
        previous = shown;
    }
});

it("reaches every sign in order without a pointer", () => {
    render(<MorTail />);
    const words = FIRST_SIGNS.flatMap(({ unit, signs }) => signs.map((word) => word + unit));
    const press = (name: string) => {
        fireEvent.click(screen.getByRole("button", { name }));
        return screen.getByRole("status").textContent;
    };
    expect(words.map(() => press("Next sign"))).toEqual(words);
    expect(press("Next sign")).toBe(words[0]);
    expect(press("Previous sign")).toBe(words[39]);
});

it("stops the eyes when the learner asks for less motion while the page is open", () => {
    let reduce = false;
    vi.stubGlobal("matchMedia", () => ({ matches: reduce }));
    render(<MorTail />);
    const eyes = () => screen.getByRole("img").style.getPropertyValue("--look-x");
    fireEvent.pointerMove(window, { clientX: 300, clientY: 0 });
    const before = eyes();
    expect(before).not.toBe("");
    reduce = true;
    fireEvent.pointerMove(window, { clientX: -300, clientY: 0 });
    expect(eyes()).toBe(before);
});
