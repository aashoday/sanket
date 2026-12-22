import { describe, expect, it } from "vitest";
import { themeScript } from "./theme";

function run(saved: string | null, systemDark: boolean): boolean {
    let dark = false;
    const root = { dataset: {}, classList: { toggle: (_: string, on: boolean) => (dark = on) } };
    new Function("document", "localStorage", "matchMedia", "window", themeScript)(
        { documentElement: root },
        { getItem: () => saved },
        () => ({ matches: systemDark, addEventListener: () => {} }),
        { addEventListener: () => {} },
    );
    return dark;
}

describe("themeScript", () => {
    it.each([
        [null, true, true],
        [null, false, false],
        ["system", true, true],
        ["light", true, false],
        ["dark", false, true],
    ])("saved %s with system dark %s gives dark %s", (saved, systemDark, expected) => {
        expect(run(saved, systemDark)).toBe(expected);
    });
    it("follows a theme change made in another tab", () => {
        const handlers: Record<
            string,
            (e: { key: string | null; newValue: string | null }) => void
        > = {};
        let dark = false;
        let stored: string | null = "light";
        const root = {
            dataset: {} as Record<string, string>,
            classList: { toggle: (_: string, on: boolean) => (dark = on) },
        };
        new Function("document", "localStorage", "matchMedia", "window", themeScript)(
            { documentElement: root },
            { getItem: () => stored },
            () => ({ matches: false, addEventListener: () => {} }),
            {
                addEventListener: (name: string, fn: (typeof handlers)[string]) =>
                    (handlers[name] = fn),
            },
        );
        expect(dark).toBe(false);
        stored = "dark";
        handlers.storage({ key: "sanket-theme", newValue: "dark" });
        expect(dark).toBe(true);
    });
    it("ignores a queued storage event older than the stored preference", () => {
        const handlers: Record<
            string,
            (e: { key: string | null; newValue: string | null }) => void
        > = {};
        let dark = false;
        const root = {
            dataset: {} as Record<string, string>,
            classList: { toggle: (_: string, on: boolean) => (dark = on) },
        };
        new Function("document", "localStorage", "matchMedia", "window", themeScript)(
            { documentElement: root },
            { getItem: () => "light" }, // this tab already chose light
            () => ({ matches: false, addEventListener: () => {} }),
            {
                addEventListener: (name: string, fn: (typeof handlers)[string]) =>
                    (handlers[name] = fn),
            },
        );
        handlers.storage({ key: "sanket-theme", newValue: "dark" }); // older event, delivered late
        expect(dark).toBe(false);
        expect(root.dataset.theme).toBe("light");
    });
});
