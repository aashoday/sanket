import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

import { SignPanel } from "@/components/maintainer/sign-panel";
import type { Role } from "@/lib/maintainer/roles";
import type { Sign } from "@/lib/maintainer/signs";

const sign: Sign = {
    slug: "hello",
    word: "Hello",
    include_class: null,
    practice: true,
    steps: ["Raise your hand."],
    clip_version: 1,
    regional_note: null,
    status: "in_review",
    reviewer: null,
    updated_at: "2026-12-27T10:00:00+00:00",
    lesson_signs: [],
};

const html = (roles: Role[]) =>
    renderToStaticMarkup(
        <SignPanel sign={sign} roles={roles} busy={false} error={null} onAction={() => {}} />,
    );

it("shows the steps and only the allowed buttons", () => {
    expect(html(["signer"])).toContain("Raise your hand.");
    expect(html(["signer"])).toContain('aria-current="step"');
    expect(html(["signer"])).toContain("Approve as signer");
    expect(html(["maintainer"])).not.toContain("Approve as signer");
    expect(html(["maintainer"])).toContain("Back to draft");
    expect(html(["maintainer"])).not.toContain("Ask for a review");
});
