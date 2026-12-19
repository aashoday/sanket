import { describe, expect, it } from "vitest";

import sample from "@/content/sample.json";
import {
    NOT_REVIEWED_LABEL,
    REVIEWED_LABEL,
    changeClip,
    offeredInPractice,
    reviewChip,
    validateContent,
} from "@/lib/content/rules";
import { contentSchema, signSchema, type Content } from "@/lib/content/schema";

/** A fresh copy of the valid sample. Each test changes its own copy. */
function makeContent(): Content {
    return contentSchema.parse(structuredClone(sample));
}

function pathsOf(content: unknown): string[] {
    return validateContent(content).map((error) => error.path);
}

describe("validateContent", () => {
    it("accepts the sample", () => {
        expect(validateContent(sample)).toEqual([]);
    });

    it.each(["Hello", "thank_you", "-hello", "hello-", "a--b", "hello world", ""])(
        "rejects the slug %j",
        (slug) => {
            const content = makeContent();
            content.signs[0].slug = slug;
            expect(pathsOf(content)).toEqual(["signs[0].slug"]);
        },
    );

    it("rejects a slug that two signs use", () => {
        const content = makeContent();
        content.signs[1].slug = "hello";
        expect(validateContent(content)).toContainEqual({
            path: "signs[1].slug",
            message: '"hello" is already used by signs[0].',
        });
    });

    it("rejects a lesson id that two lessons use", () => {
        const content = makeContent();
        content.lessons.push({ ...content.lessons[0] });
        expect(validateContent(content)).toEqual([
            { path: "lessons[1].id", message: '"greetings-1" is already used by lessons[0].' },
        ]);
    });

    it("rejects a sign in a lesson that does not exist", () => {
        const content = makeContent();
        content.lessons[0].signs.push("goodbye");
        expect(validateContent(content)).toEqual([
            { path: "lessons[0].signs[3]", message: 'Sign "goodbye" does not exist.' },
        ]);
    });

    it("rejects a sign that is in one lesson twice", () => {
        const content = makeContent();
        content.lessons[0].signs.push("hello");
        expect(validateContent(content)).toEqual([
            { path: "lessons[0].signs[3]", message: 'Sign "hello" is in this lesson twice.' },
        ]);
    });

    it("rejects a lesson in a unit that does not exist", () => {
        const content = makeContent();
        content.units[0].lessons.push("nope");
        expect(validateContent(content)).toEqual([
            { path: "units[0].lessons[1]", message: 'Lesson "nope" does not exist.' },
        ]);
    });

    it("rejects an INCLUDE class that does not exist", () => {
        const content = makeContent();
        content.signs[0].includeClass = "999. Nothing";
        expect(pathsOf(content)).toEqual(["signs[0].includeClass"]);
    });

    it("rejects an in-review sign with no clip", () => {
        const content = makeContent();
        content.signs[1].status = "in_review";
        expect(pathsOf(content)).toEqual(["signs[1].clip"]);
    });

    it("rejects an approved sign with no reviewer and no steps", () => {
        const content = makeContent();
        content.signs[2].status = "approved";
        content.signs[2].steps = [];
        expect(pathsOf(content)).toEqual(["signs[2].reviewer", "signs[2].steps"]);
    });

    it("accepts an approved sign with a reviewer, a clip and steps", () => {
        const content = makeContent();
        content.signs[2].status = "approved";
        content.signs[2].reviewer = "A. Signer";
        expect(validateContent(content)).toEqual([]);
    });

    it("rejects a date that is not YYYY-MM-DD", () => {
        const content = makeContent();
        content.signs[0].updated = "19-12-2026";
        expect(pathsOf(content)).toEqual(["signs[0].updated"]);
    });

    it("returns every error, not only the first", () => {
        const content = makeContent();
        content.lessons[0].signs.push("goodbye");
        content.signs[0].includeClass = "999. Nothing";
        expect(pathsOf(content)).toEqual(["lessons[0].signs[3]", "signs[0].includeClass"]);
    });

    it("returns shape errors with their paths", () => {
        expect(pathsOf({})).toEqual(["units", "lessons", "signs"]);
        expect(pathsOf(null)).toEqual(["(root)"]);
    });
    it("rejects a reviewer and a step that are only spaces", () => {
        const content = makeContent();
        content.signs[2].status = "approved";
        content.signs[2].reviewer = "   ";
        content.signs[2].steps = ["  "];
        expect(pathsOf(content)).toEqual(["signs[2].steps[0]", "signs[2].reviewer"]);
    });

    it("rejects a word that is only spaces", () => {
        const content = makeContent();
        content.signs[0].word = " ";
        expect(pathsOf(content)).toEqual(["signs[0].word"]);
    });
});

describe("changeClip", () => {
    const approved = () => ({
        ...makeContent().signs[0],
        status: "approved" as const,
        reviewer: "A. Signer",
    });

    it("sends the sign back to draft when the version changes", () => {
        const changed = changeClip(approved(), { file: "hello.glb", version: 2 }, "2026-12-20");
        expect(changed.status).toBe("draft");
        expect(changed.reviewer).toBeNull();
        expect(changed.clip).toEqual({ file: "hello.glb", version: 2 });
        expect(changed.updated).toBe("2026-12-20");
    });

    it("sends the sign back to draft when only the file changes", () => {
        const changed = changeClip(approved(), { file: "hello-b.glb", version: 1 }, "2026-12-20");
        expect(changed.status).toBe("draft");
    });

    it("returns the same sign when the clip does not change", () => {
        const sign = approved();
        expect(changeClip(sign, { file: "hello.glb", version: 1 }, "2026-12-20")).toBe(sign);
    });
});

describe("reviewChip", () => {
    it("uses the two texts of design.md", () => {
        expect(REVIEWED_LABEL).toBe("Reviewed by a signer");
        expect(NOT_REVIEWED_LABEL).toBe("Not yet reviewed by a fluent signer");
    });

    it("says reviewed only for approved", () => {
        const sign = makeContent().signs[0];
        expect(reviewChip({ ...sign, status: "approved" })).toEqual({
            reviewed: true,
            label: REVIEWED_LABEL,
        });
        for (const status of ["draft", "in_review"] as const) {
            expect(reviewChip({ ...sign, status })).toEqual({
                reviewed: false,
                label: NOT_REVIEWED_LABEL,
            });
        }
    });
});

describe("practice", () => {
    it("is on when the field is missing", () => {
        const withoutPractice = Object.fromEntries(
            Object.entries(sample.signs[0]).filter(([key]) => key !== "practice"),
        );
        expect(signSchema.parse(withoutPractice).practice).toBe(true);
    });

    it("offers a sign only with an INCLUDE class and the field on", () => {
        const sign = makeContent().signs[0];
        expect(offeredInPractice(sign)).toBe(true);
        expect(offeredInPractice({ ...sign, practice: false })).toBe(false);
        expect(offeredInPractice({ ...sign, includeClass: null })).toBe(false);
    });
});
