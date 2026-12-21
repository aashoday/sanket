import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

function tokens(selector: string): Record<string, string> {
    const start = css.indexOf(`\n${selector} {`);
    const block = css.slice(start, css.indexOf("}", start));
    const found = block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/gi);
    return Object.fromEntries([...found].map((m) => [m[1], m[2]]));
}

function luminance(hex: string): number {
    const [r, g, b] = [1, 3, 5].map((i) => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
    const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (high + 0.05) / (low + 0.05);
}

const page = ["surface", "surface-raised"];
// [foreground, backgrounds, minimum ratio]
const pairs: [string, string[], number][] = [
    ["ink", [...page, "surface-sunken", "stage", "brand-soft"], 4.5],
    ["ink", ["match-soft", "nomatch-soft", "unsure-soft", "danger-soft"], 4.5],
    ["ink-muted", [...page, "surface-sunken"], 4.5],
    ["brand", [...page, "brand-soft"], 4.5],
    ["surface-raised", ["brand"], 4.5], // primary button text
    ["accent-ink", page, 4.5],
    ["match", [...page, "match-soft"], 4.5],
    ["nomatch", [...page, "nomatch-soft"], 4.5],
    ["danger", [...page, "danger-soft"], 4.5],
    ["line-strong", page, 3],
    ["focus", page, 3],
];

const light = tokens(":root");
const themes = { light, dark: { ...light, ...tokens(".dark") } };

it("gives 21:1 for black on white", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21);
});

describe.each(Object.entries(themes))("%s theme", (_, theme) => {
    const cases = pairs.flatMap(([fg, bgs, min]) => bgs.map((bg) => [fg, bg, min] as const));
    it.each(cases)("%s on %s is at least %s:1", (fg, bg, min) => {
        expect(theme[fg], fg).toBeDefined();
        expect(theme[bg], bg).toBeDefined();
        expect(contrast(theme[fg], theme[bg])).toBeGreaterThanOrEqual(min);
    });
});
