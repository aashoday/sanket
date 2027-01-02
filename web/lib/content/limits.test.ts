import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import sample from "@/content/sample.json";
import { validateContent } from "@/lib/content/rules";
import { TEXT_LIMITS } from "@/lib/content/schema";

const sql = readFileSync("supabase/migrations/20270102180000_text_limits.sql", "utf8");

/** The errors of the sample course after one change of its first sign, lesson and unit. */
function errorsOf(change: (course: typeof sample) => void) {
    const course = structuredClone(sample);
    change(course);
    return validateContent(course);
}

describe("the text limits", () => {
    it.each([
        ["slug_length", TEXT_LIMITS.slug],
        ["units_title_length", TEXT_LIMITS.title],
        ["lessons_title_length", TEXT_LIMITS.title],
        ["signs_word_length", TEXT_LIMITS.word],
        ["signs_include_class_length", TEXT_LIMITS.includeClass],
        ["signs_regional_note_length", TEXT_LIMITS.regionalNote],
        ["signs_steps_count", TEXT_LIMITS.steps],
        ["signs_steps_length", TEXT_LIMITS.step],
        ["team_public_name_length", TEXT_LIMITS.reviewer],
        ["sign_review_log_note_length", TEXT_LIMITS.reviewNote],
    ])("%s is the same in the database", (rule, limit) => {
        const check = sql.split(`constraint ${rule} check`)[1]?.split("\n")[0];
        expect(check?.match(/\d+/)?.[0]).toBe(String(limit));
    });

    it("refuse the same characters as the database", () => {
        const pattern = /'(\[\\u0001[^']+\])'/.exec(sql)![1];
        const refused = new RegExp(pattern);
        const different = [];
        for (let code = 1; code <= 0xffff; code++) {
            const word = `a${String.fromCharCode(code)}b`;
            const accepted = errorsOf((c) => void (c.signs[0].word = word)).length === 0;
            if (accepted === refused.test(word)) different.push(code);
        }
        expect(different).toEqual([]);
    });

    it("accept the longest text, and count an emoji as one character", () => {
        const word = "👋".repeat(TEXT_LIMITS.word);
        expect(errorsOf((c) => void (c.signs[0].word = word))).toEqual([]);
        expect(errorsOf((c) => void (c.signs[0].word = `${word}a`))).toEqual([
            { path: "signs[0].word", message: "Use at most 60 characters." },
        ]);
    });

    it("refuse too many steps, a long step and a long title", () => {
        const steps = Array<string>(TEXT_LIMITS.steps).fill("a".repeat(TEXT_LIMITS.step));
        expect(errorsOf((c) => void (c.signs[0].steps = steps))).toEqual([]);
        expect(errorsOf((c) => void (c.signs[0].steps = [...steps, "a"]))).toEqual([
            { path: "signs[0].steps", message: "Use at most 12 steps." },
        ]);
        expect(errorsOf((c) => void (c.signs[0].steps = ["a".repeat(301)]))).toEqual([
            { path: "signs[0].steps[0]", message: "Use at most 300 characters." },
        ]);
        expect(errorsOf((c) => void (c.units[0].title = "a".repeat(81)))).toEqual([
            { path: "units[0].title", message: "Use at most 80 characters." },
        ]);
    });

    it("name the hidden character", () => {
        expect(errorsOf((c) => void (c.signs[0].word = "Hel\u202elo"))).toEqual([
            { path: "signs[0].word", message: "Remove the character U+202E from the text." },
        ]);
    });
});
