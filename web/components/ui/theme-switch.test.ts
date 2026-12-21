import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { ThemeSwitch } from "@/components/ui/theme-switch";

it("has three choices with System pressed on the server", () => {
    const html = renderToStaticMarkup(createElement(ThemeSwitch));
    expect(html.match(/<button/g)).toHaveLength(3);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-pressed="true"[^>]*>system/);
});
