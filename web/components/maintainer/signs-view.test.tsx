import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

import { SignsView } from "@/components/maintainer/signs-view";
import type { Sign } from "@/lib/maintainer/signs";

const sign: Sign = {
    slug: "hello",
    word: "Hello",
    include_class: null,
    practice: true,
    steps: [],
    clip_version: null,
    regional_note: null,
    status: "draft",
    reviewer: null,
    updated_at: "2026-12-27T10:00:00+00:00",
    lesson_signs: [{ lessons: { title: "Greetings" } }],
};

it("shows each state", () => {
    expect(renderToStaticMarkup(<SignsView signs={undefined} />)).toContain("Loading");
    expect(renderToStaticMarkup(<SignsView signs={null} />)).toContain("Could not load");
    expect(renderToStaticMarkup(<SignsView signs={[]} />)).toContain("No signs here.");
    const html = renderToStaticMarkup(<SignsView signs={[sign]} />);
    for (const text of ["Hello", "Greetings", "No clip", "2026"]) expect(html).toContain(text);
});
