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
});
