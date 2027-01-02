import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

function tokens(selector: string): Record<string, string> {
    const block = css.split(`\n${selector} {`)[1].split("\n}")[0];
    return Object.fromEntries(
        Array.from(block.matchAll(/--([\w-]+): (#[0-9a-f]{6});/g), ([, name, hex]) => [name, hex]),
    );
}

function luminance(hex: string): number {
    const [r, g, b] = [1, 3, 5].map((i) => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
    const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
    return (light + 0.05) / (dark + 0.05);
}

const light: Record<string, string> = { white: "#ffffff", ...tokens(":root") };
const themes = { light, dark: { ...light, ...tokens(".dark") } };

const PAGES = ["surface", "surface-raised", "surface-sunken"];
/** Text and the surfaces it is used on: at least 4.5:1. */
const TEXT = [
    ...["ink", "ink-muted", "brand", "accent-ink", "match", "nomatch", "danger"].map((name) => [
        name,
        PAGES,
    ]),
    ["surface-raised", ["brand"]],
    ["ink", ["brand-soft", "stage", "match-soft", "nomatch-soft", "unsure-soft", "danger-soft"]],
    ["match", ["match-soft"]],
    ["nomatch", ["nomatch-soft"]],
    ["danger", ["danger-soft"]],
    ["night", ["accent", "teal"]],
    ["white", ["night", "sky"]],
    ["panel-ink", ["panel-sun", "panel-teal"]],
    ["panel-on-ink", ["panel-ink"]],
] as [string, string[]][];
/** Control borders, the focus ring, and the edge of a feather that is not lit: at least 3:1. */
const CONTROLS: [string, string[]][] = [
    ["line-strong", PAGES],
    ["focus", PAGES],
    ["feather-off-line", PAGES],
    ["night-feather-off-line", ["night", "sky"]],
    ["panel-sun-feather-off-line", ["panel-sun"]],
];

describe.each(Object.entries(themes))("colours in the %s theme", (_name, theme) => {
    it.each([
        ...TEXT.flatMap(([a, on]) => on.map((b) => [a, b, 4.5] as const)),
        ...CONTROLS.flatMap(([a, on]) => on.map((b) => [a, b, 3] as const)),
    ])("%s on %s is at least %s:1", (a, b, least) => {
        expect(contrast(theme[a], theme[b])).toBeGreaterThanOrEqual(least);
    });
});

it("hides the header, the tabs and the footer in a lesson, but not without a connection", () => {
    expect(css).toMatch(
        /body:has\(\[data-full-screen\]\):not\(:has\(\[data-offline\]\)\) > :is\(header, nav, footer\) \{\s*display: none;/,
    );
});
