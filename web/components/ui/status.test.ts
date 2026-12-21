import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProgressRing } from "@/components/ui/progress-ring";
import { ReviewChip } from "@/components/ui/review-chip";

describe("ReviewChip", () => {
    it.each([
        [true, "Reviewed by a signer"],
        [false, "Not yet reviewed by a fluent signer"],
    ])("reviewed=%s says %s", (reviewed, text) => {
        expect(renderToStaticMarkup(createElement(ReviewChip, { reviewed }))).toContain(text);
    });
});

describe("ProgressRing", () => {
    it.each([
        [18, 30, 60],
        [40, 30, 100],
        [5, 0, 0],
    ])("%s of %s shows %s%", (value, max, percent) => {
        const html = renderToStaticMarkup(
            createElement(ProgressRing, { value, max, label: "Daily goal" }),
        );
        expect(html).toContain(`aria-valuenow="${percent}"`);
    });
});
