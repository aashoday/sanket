import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button } from "@/components/ui/button";

describe("Button", () => {
    it("applies a className given as a function", () => {
        const html = renderToStaticMarkup(
            createElement(Button, {
                disabled: true,
                className: (state) => (state.disabled ? "text-red-500" : "text-blue-500"),
            }),
        );
        expect(html).toContain("text-red-500");
    });
});
