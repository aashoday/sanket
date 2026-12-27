import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

import { SignEditor } from "@/components/maintainer/sign-editor";
import type { Sign } from "@/lib/maintainer/signs";

const sign = {
    word: "Hello",
    steps: [],
    regional_note: null,
    include_class: null,
    practice: true,
    status: "draft",
} as unknown as Sign;

const html = (status: Sign["status"]) =>
    renderToStaticMarkup(
        <SignEditor
            sign={{ ...sign, status }}
            busy={false}
            onSave={() => {}}
            onUpload={() => {}}
        />,
    );

it("warns and locks the upload when the sign is not a draft", () => {
    expect(html("draft")).toContain('type="file"');
    expect(html("draft")).not.toContain("back to draft");
    expect(html("approved")).not.toContain('type="file"');
    expect(html("approved")).toContain("back to draft");
});

it("locks every field while busy", () => {
    const busy = renderToStaticMarkup(
        <SignEditor sign={sign} busy onSave={() => {}} onUpload={() => {}} />,
    );
    expect(busy).toContain('<fieldset disabled=""');
});
