// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProgressProvider } from "./progress-provider";
import { BottomNav, TopNav } from "./site-nav";

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

afterEach(cleanup);

function current(name: string): string[] {
    const nav = screen.getByRole("navigation", { name });
    return within(nav)
        .getAllByRole("link")
        .filter((link) => link.getAttribute("aria-current") === "page")
        .map((link) => link.textContent ?? "");
}

describe("site navigation", () => {
    it("marks only Home on the home page", () => {
        pathname = "/";
        render(<BottomNav />);
        expect(current("Tabs")).toEqual(["Home"]);
    });

    it("marks Learn on a lesson page", () => {
        pathname = "/learn/1";
        render(<TopNav />, { wrapper: ProgressProvider });
        expect(current("Main")).toEqual(["Learn"]);
    });
});
