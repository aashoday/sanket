// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { FIRST_SIGNS } from "@/lib/first-signs";
import { MorTail } from "./mor-tail";

afterEach(cleanup);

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
