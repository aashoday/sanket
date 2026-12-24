// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { OfflineGate } from "./offline-gate";

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

it("says when a retry cannot proceed", () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    render(<OfflineGate>page</OfflineGate>);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(screen.getByRole("status").textContent).toBe("You are still offline.");
});
