// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SettingsPage from "@/app/(site)/settings/page";
import { CameraStatus } from "./camera-status";
import { ProgressProvider } from "./progress-provider";
import { SettingsButton } from "./settings-button";
import { BottomNav, TopNav } from "./site-nav";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

const media = Object.assign(new EventTarget(), { matches: false });
beforeEach(() => {
    media.matches = false;
    vi.stubGlobal("matchMedia", () => media);
});
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(navigator, "permissions");
    Reflect.deleteProperty(navigator, "mediaDevices");
});

/** The permission that the browser tells. Null stands for a browser that does not tell it. */
function camera(state: PermissionState | null) {
    const permission = Object.assign(new EventTarget(), { state });
    const query = () =>
        state === null ? Promise.reject(new TypeError()) : Promise.resolve(permission);
    Object.defineProperty(navigator, "permissions", { value: { query }, configurable: true });
    return permission;
}
/** The answer of the learner to the pop-up of the browser. */
function pop(answer: () => Promise<unknown>) {
    const getUserMedia = vi.fn(answer);
    Object.defineProperty(navigator, "mediaDevices", {
        value: { getUserMedia },
        configurable: true,
    });
    return getUserMedia;
}
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve)));

describe("the gear", () => {
    const openPanel = async (place = <TopNav />) => {
        render(place, { wrapper: ProgressProvider });
        fireEvent.click(screen.getByRole("button", { name: "Settings" }));
        return within(await screen.findByRole("dialog", { name: "Settings" }));
    };

    it("opens a panel with sound, theme and the link to all settings", async () => {
        const panel = await openPanel();
        expect(panel.getByRole("group", { name: "Sound" })).toBeDefined();
        expect(panel.getByRole("group", { name: "Theme" })).toBeDefined();
        const link = panel.getByRole("link", { name: "All settings" });
        expect(link.getAttribute("href")).toBe("/settings");
    });

    it("has no link in a lesson, because that would end the lesson", async () => {
        const panel = await openPanel(<SettingsButton inLesson />);
        expect(panel.getByRole("group", { name: "Sound" })).toBeDefined();
        expect(panel.queryByRole("link")).toBeNull();
    });
});

describe("the bars", () => {
    function scrollTo(y: number) {
        Object.defineProperty(window, "scrollY", { value: y, configurable: true });
        act(() => void window.dispatchEvent(new Event("scroll")));
    }
    const tabs = () => screen.getByRole("navigation", { name: "Tabs" }).classList;

    beforeEach(() => {
        Object.defineProperty(document.documentElement, "scrollHeight", {
            value: 5000,
            configurable: true,
        });
        scrollTo(0);
    });
    afterEach(() => {
        Reflect.deleteProperty(document.documentElement, "scrollHeight");
        scrollTo(0);
    });

    it("leave on a scroll down, and come back on a scroll up and at the end", () => {
        render(<BottomNav />);
        scrollTo(50);
        expect(tabs().contains("translate-y-full")).toBe(false);
        scrollTo(400);
        expect(tabs().contains("translate-y-full")).toBe(true);
        scrollTo(300);
        expect(tabs().contains("translate-y-full")).toBe(false);
        scrollTo(5000);
        expect(tabs().contains("translate-y-full")).toBe(false);
    });

    it("stay with reduced motion, and come back when the learner turns it on", () => {
        render(<BottomNav />);
        scrollTo(400);
        expect(tabs().contains("translate-y-full")).toBe(true);
        media.matches = true;
        act(() => void media.dispatchEvent(new Event("change")));
        expect(tabs().contains("translate-y-full")).toBe(false);
        scrollTo(800);
        expect(tabs().contains("translate-y-full")).toBe(false);
    });

    it("leave the sound and settings buttons on the screen", () => {
        render(<TopNav />, { wrapper: ProgressProvider });
        scrollTo(400);
        const gone = screen.getByRole("navigation", { name: "Main" }).closest(".-translate-y-full");
        expect(gone).not.toBeNull();
        for (const name of ["Sound", "Settings"]) {
            expect(gone?.contains(screen.getByRole("button", { name }))).toBe(false);
        }
    });
});

describe("the settings page", () => {
    it("links to the maintainer area", () => {
        render(<SettingsPage />);
        const link = screen.getByRole("link", { name: "Maintainer area" });
        expect(link.getAttribute("href")).toBe("/maintainer");
    });

    it("opens the pop-up of the browser, and then says that the camera is on", async () => {
        const stop = vi.fn();
        const ask = pop(() => Promise.resolve({ getTracks: () => [{ stop }] }));
        camera("prompt");
        render(<CameraStatus />);
        fireEvent.click(screen.getByRole("button", { name: "Turn on" }));
        await screen.findByText("Camera is on");
        // Only the camera, and only for the permission.
        expect(ask).toHaveBeenCalledExactlyOnceWith({ video: true });
        expect(stop).toHaveBeenCalledOnce();
        expect(document.activeElement).toBe(screen.getByRole("status"));
    });

    it("asks again after the learner closed the pop-up, without a warning", async () => {
        const ask = pop(() => Promise.reject(new DOMException("", "NotAllowedError")));
        camera("prompt");
        render(<CameraStatus />);
        for (const times of [1, 2]) {
            fireEvent.click(screen.getByRole("button", { name: "Turn on" }));
            await settle();
            expect(ask).toHaveBeenCalledTimes(times);
            expect(screen.getByRole("status").textContent).toBe("Turn on");
        }
    });

    it.each([
        ["NotAllowedError", "denied", "Your browser blocks the camera"],
        ["NotFoundError", "prompt", "No camera found"],
        ["NotReadableError", "prompt", "The camera did not start"],
    ] as const)("explains %s", async (name, state, text) => {
        pop(() => Promise.reject(new DOMException("", name)));
        camera(state);
        render(<CameraStatus />);
        fireEvent.click(screen.getByRole("button", { name: "Turn on" }));
        await screen.findByText(new RegExp(text));
    });

    it("still works when the browser does not tell the permission", async () => {
        pop(() => Promise.reject(new DOMException("", "NotAllowedError")));
        camera(null);
        render(<CameraStatus />);
        fireEvent.click(screen.getByRole("button", { name: "Turn on" }));
        await screen.findByText(/Your browser blocks the camera/);
    });

    it("follows a change in the settings of the browser", async () => {
        const permission = camera("prompt");
        render(<CameraStatus />);
        await settle();
        permission.state = "granted";
        act(() => void permission.dispatchEvent(new Event("change")));
        expect(screen.getByRole("status").textContent).toBe("Camera is on");
    });

    describe("with the camera button of the browser", () => {
        beforeEach(() => {
            vi.stubGlobal("HTMLCameraElement", class {});
            // jsdom does not know this new element.
            vi.spyOn(console, "error").mockImplementation(() => {});
        });
        afterEach(() => void vi.restoreAllMocks());

        async function blocked() {
            const permission = camera("denied");
            const { container, unmount } = render(<CameraStatus />);
            await settle();
            const button = container.querySelector("camera")!;
            /** The browser starts the camera, and tells it with this event. */
            const start = (event: "track" | "stream") => {
                const stop = vi.fn();
                const track = { stop };
                const started =
                    event === "track" ? { track } : { stream: { getTracks: () => [track] } };
                Object.assign(button, started);
                act(() => void button.dispatchEvent(new Event(event)));
                return stop;
            };
            return { permission, button, start, unmount };
        }

        it.each(["track", "stream"] as const)("stops the camera after '%s'", async (event) => {
            const { button, start } = await blocked();
            expect(button.hasAttribute("inert")).toBe(false);
            expect(screen.queryByRole("button")).toBeNull();
            expect(start(event)).toHaveBeenCalledOnce();
            expect(screen.getByRole("status").textContent).toBe("Camera is on");
            expect(button.hasAttribute("inert")).toBe(true);
        });

        it("stops a camera that starts after the page knows about the permission", async () => {
            const { permission, button, start } = await blocked();
            permission.state = "granted";
            act(() => void permission.dispatchEvent(new Event("change")));
            expect(screen.getByRole("status").textContent).toBe("Camera is on");
            expect(button.isConnected).toBe(true);
            expect(start("track")).toHaveBeenCalledOnce();
        });

        it("stops a camera that starts after the learner left the page", async () => {
            const { start, unmount } = await blocked();
            unmount();
            expect(start("track")).toHaveBeenCalledOnce();
        });
    });
});
