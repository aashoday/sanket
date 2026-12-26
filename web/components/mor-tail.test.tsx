// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { COURSE_UNITS } from "@/lib/course-outline";
import { MorTail } from "./mor-tail";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const feathers = () => screen.getByRole("img").querySelectorAll("use");

it("has one feather for each sign", () => {
    render(<MorTail units={COURSE_UNITS} />);
    expect(feathers()).toHaveLength(40);
});

it("shows the word of the feather you tap", () => {
    render(<MorTail units={COURSE_UNITS} />);
    // The first unit is drawn last, on top of the others.
    fireEvent.pointerDown(feathers()[39]);
    expect(screen.getByRole("status").textContent).toBe("HelloGreetings");
});

it("shows another sign each time you press Mor", () => {
    render(<MorTail units={COURSE_UNITS} />);
    const words = COURSE_UNITS.flatMap(({ title, signs }) => signs.map(({ word }) => word + title));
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
    render(<MorTail units={COURSE_UNITS} />);
    const words = COURSE_UNITS.flatMap(({ title, signs }) => signs.map(({ word }) => word + title));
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
    render(<MorTail units={COURSE_UNITS} />);
    const eyes = () => screen.getByRole("img").style.getPropertyValue("--look-x");
    fireEvent.pointerMove(window, { clientX: 300, clientY: 0 });
    const before = eyes();
    expect(before).not.toBe("");
    reduce = true;
    fireEvent.pointerMove(window, { clientX: -300, clientY: 0 });
    expect(eyes()).toBe(before);
});
