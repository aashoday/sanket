import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { Card } from "@/components/ui/card";

it("renders its content and extra classes", () => {
    const html = renderToStaticMarkup(createElement(Card, { className: "mt-2" }, "Hello"));
    expect(html).toContain("mt-2");
    expect(html).toContain("Hello");
});
