// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { RouteFocus } from "./route-focus";

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

afterEach(cleanup);

function Page() {
    return (
        <main>
            <h1 tabIndex={-1}>Title</h1>
            <RouteFocus />
        </main>
    );
}

it("focuses the heading only after the route changes", () => {
    const { rerender } = render(<Page />);
    expect(document.activeElement).toBe(document.body);

    pathname = "/learn";
    rerender(<Page />);
    expect(document.activeElement).toBe(screen.getByRole("heading"));
});
