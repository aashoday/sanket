import { expect, it } from "vitest";

import { createInitialState } from "@/lib/progress/state";
import { joinedBy, signerFor } from "./cast";

const after = (lessons: number) => ({
    ...createInitialState(),
    lessons: Object.fromEntries(
        Array.from({ length: lessons }, (_, i) => [`lesson-${i}`, "2026-12-27"]),
    ),
});

it("starts with Noor, and a new signer signs each next lesson", () => {
    expect([0, 1, 2, 3, 4].map((done) => signerFor(after(done)))).toEqual([
        "noor",
        "maya",
        "dev",
        "kiran",
        "ayaan",
    ]);
});

it("takes turns when all have joined", () => {
    expect([5, 6, 9, 10].map((done) => signerFor(after(done)))).toEqual([
        "noor",
        "maya",
        "ayaan",
        "noor",
    ]);
});

it("brings one signer with each of the first 4 lessons, who signs the next lesson", () => {
    for (const done of [1, 2, 3, 4]) {
        expect(joinedBy(after(done - 1), after(done))).toBe(signerFor(after(done)));
    }
    expect(joinedBy(after(4), after(5))).toBeNull();
});

it("brings nobody for a repeated lesson", () => {
    expect(joinedBy(after(2), after(2))).toBeNull();
});
