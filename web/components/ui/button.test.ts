import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button, buttonVariants } from "@/components/ui/button";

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
    it("is at least 44 px tall", () => {
        expect(renderToStaticMarkup(createElement(Button))).toContain("min-h-target");
    });
    it("gives a link the same text size and border as a button", () => {
        const classes = buttonVariants({ variant: "outline", size: "lg" }).split(" ");
        expect(classes).toContain("text-base");
        expect(classes).not.toContain("text-sm");
        expect(classes).not.toContain("border-transparent");
    });
    it("shows a choice in another colour than the main action", () => {
        expect(buttonVariants({ variant: "chosen" })).toContain("bg-primary");
        expect(buttonVariants()).toContain("bg-saffron");
    });
    it("keeps the large size at 48 px, not 44", () => {
        const html = renderToStaticMarkup(createElement(Button, { size: "lg" }));
        expect(html).toContain("min-h-12");
        expect(html).not.toContain("min-h-target");
    });
});
