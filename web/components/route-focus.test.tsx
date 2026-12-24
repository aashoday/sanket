// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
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

it("focuses a heading that appears after loading", async () => {
    pathname = "/";
    const view = (ready: boolean) => (
        <main>
            {ready && <h1 tabIndex={-1}>Title</h1>}
            <RouteFocus />
        </main>
    );
    const { rerender } = render(view(false));

    pathname = "/learn";
    rerender(view(false));
    rerender(view(true));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("heading")));
});

it("skips a heading that cannot take focus", () => {
    pathname = "/";
    // jsdom can focus hidden elements, so a heading without tabIndex stands in for one.
    const view = () => (
        <main>
            <h1>Old</h1>
            <h1 tabIndex={-1}>New</h1>
            <RouteFocus />
        </main>
    );
    const { rerender } = render(view());

    pathname = "/learn";
    rerender(view());
    expect(document.activeElement).toBe(screen.getByText("New"));
});

it("waits past the offline heading for the page heading", async () => {
    pathname = "/";
    const view = (online: boolean) => (
        <main>
            {online ? (
                <h1 tabIndex={-1}>Page</h1>
            ) : (
                <div data-offline>
                    <h1 tabIndex={-1}>Offline</h1>
                </div>
            )}
            <RouteFocus />
        </main>
    );
    const { rerender } = render(view(false));

    pathname = "/learn";
    rerender(view(false));
    expect(document.activeElement).toBe(document.body);
    rerender(view(true));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByText("Page")));
});

it("does not take focus back after the user moves it", async () => {
    pathname = "/";
    const view = (ready: boolean) => (
        <main>
            <button type="button">Other</button>
            {ready && <h1 tabIndex={-1}>Title</h1>}
            <RouteFocus />
        </main>
    );
    const { rerender } = render(view(false));

    pathname = "/learn";
    rerender(view(false));
    screen.getByRole("button").focus();
    rerender(view(true));
    await new Promise((resolve) => setTimeout(resolve));
    expect(document.activeElement).toBe(screen.getByRole("button"));
});
