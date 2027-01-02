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
});

function camera(query: () => Promise<unknown>) {
    Object.defineProperty(navigator, "permissions", { value: { query }, configurable: true });
}

describe("the gear", () => {
    const openPanel = async (place = <TopNav />) => {
        render(place, { wrapper: ProgressProvider });
        fireEvent.click(screen.getByRole("button", { name: "Settings" }));
        return within(await screen.findByRole("dialog", { name: "Settings" }));
    };

    it("opens a panel with sound, theme and the link to all settings", async () => {
        const panel = await openPanel();
        expect(panel.getByRole("button", { name: "Sound" })).toBeDefined();
        expect(panel.getByRole("group", { name: "Theme" })).toBeDefined();
        const link = panel.getByRole("link", { name: "All settings" });
        expect(link.getAttribute("href")).toBe("/settings");
    });

    it("has no link in a lesson, because that would end the lesson", async () => {
        const panel = await openPanel(<SettingsButton inLesson />);
        expect(panel.getByRole("button", { name: "Sound" })).toBeDefined();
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

    it("come back when a larger window shows the end of the page", () => {
        render(<BottomNav />);
        scrollTo(400);
        const resizeTo = (height: number) => {
            vi.stubGlobal("innerHeight", height);
            act(() => void window.dispatchEvent(new Event("resize")));
        };
        // The address bar of a phone hides.
        resizeTo(window.innerHeight + 60);
        expect(tabs().contains("translate-y-full")).toBe(true);
        resizeTo(document.documentElement.scrollHeight - 400);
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

    it("shows the camera permission, also when it changes", async () => {
        const permission = Object.assign(new EventTarget(), { state: "prompt" });
        camera(() => Promise.resolve(permission));
        render(<CameraStatus />);
        await screen.findByText(/Your browser will ask you/);
        permission.state = "denied";
        act(() => void permission.dispatchEvent(new Event("change")));
        expect(screen.getByRole("status").textContent).toContain("The camera is blocked");
    });

    it("says so when the browser does not tell the permission", async () => {
        camera(() => Promise.reject(new TypeError()));
        render(<CameraStatus />);
        await screen.findByText(/does not tell us/);
    });
});
