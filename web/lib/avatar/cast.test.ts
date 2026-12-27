import { expect, it } from "vitest";

import { createInitialState } from "@/lib/progress/state";
import { joinedBy, signerFor } from "./cast";

const after = (lessons: number) => ({
    ...createInitialState(),
    lessons: Object.fromEntries(
        Array.from({ length: lessons }, (_, i) => [`lesson-${i}`, "2026-12-27"]),
    ),
});

const COURSE = Array.from({ length: 8 }, (_, i) => `lesson-${i}`);
/** The signer of the next new lesson after this many. */
const next = (done: number) => signerFor(after(done), `lesson-${done}`, COURSE);

it("starts with Noor, and a new signer signs each next lesson", () => {
    expect([0, 1, 2, 3, 4].map(next)).toEqual(["noor", "maya", "dev", "kiran", "ayaan"]);
});

it("takes turns when all have joined", () => {
    expect([5, 6, 9, 10].map(next)).toEqual(["noor", "maya", "ayaan", "noor"]);
});

it("brings one signer with each of the first 4 lessons, who signs the next lesson", () => {
    for (const done of [1, 2, 3, 4]) {
        expect(joinedBy(after(done - 1), after(done))).toBe(next(done));
    }
    expect(joinedBy(after(4), after(5))).toBeNull();
});

it("brings nobody for a repeated lesson", () => {
    expect(joinedBy(after(2), after(2))).toBeNull();
});

it("takes turns also in repeated lessons, when all lessons are done", () => {
    expect(COURSE.map((lesson) => signerFor(after(8), lesson, COURSE))).toEqual([
        "noor",
        "maya",
        "dev",
        "kiran",
        "ayaan",
        "noor",
        "maya",
        "dev",
    ]);
});

it("does not use a signer who has not joined for a repeated lesson", () => {
    // Only the last lesson is done, so only Noor and Maya are there.
    const state = { ...createInitialState(), lessons: { "lesson-7": "2026-12-27" } };
    expect(signerFor(state, "lesson-7", COURSE)).toBe("maya");
    // A lesson that is no longer in the course.
    expect(signerFor(after(3), "lesson-1", [])).toBe("noor");
});
