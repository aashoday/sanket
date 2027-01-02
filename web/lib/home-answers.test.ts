import { expect, it } from "vitest";
import { BUNDLED_COURSE } from "@/lib/content/client";
import type { Content } from "@/lib/content/schema";
import { readyAnswer, reviewAnswer } from "./home-answers";

/** The course with a clip for each sign of these lessons. */
function withClips(lessons: string[]): Content {
    const ready = new Set(
        BUNDLED_COURSE.lessons.filter(({ id }) => lessons.includes(id)).flatMap((l) => l.signs),
    );
    return {
        ...BUNDLED_COURSE,
        signs: BUNDLED_COURSE.signs.map((sign) => ({
            ...sign,
            clip: ready.has(sign.slug) ? { file: `${sign.slug}.glb`, version: 1 } : null,
        })),
    };
}

it("says which units are ready and which are coming", () => {
    const today = withClips(["greetings-1", "greetings-2", "family-1", "family-2"]);
    expect(readyAnswer(today, true)).toBe(
        "Greetings and Family: 20 signs. More is coming in Colours and Days.",
    );
    expect(readyAnswer(today, false)).toMatch(/Practice is not ready yet\.$/);
});

it("names a unit twice when only a part of it is ready", () => {
    expect(readyAnswer(withClips(["greetings-1"]), true)).toMatch(
        /^Greetings: \d+ signs\. More is coming in Greetings, Family, Colours and Days\.$/,
    );
});

it("promises nothing without lessons, and nothing more when all are ready", () => {
    expect(readyAnswer(withClips([]), true)).toBe("The lessons are not ready yet.");
    const all = withClips(BUNDLED_COURSE.lessons.map(({ id }) => id));
    expect(readyAnswer(all, true)).toMatch(/^Greetings, Family, Colours and Days: \d+ signs\.$/);
});

it("says how many signs a fluent signer approved", () => {
    const course = (approved: number) => ({
        signs: BUNDLED_COURSE.signs.map((sign, i) => ({
            ...sign,
            status: i < approved ? ("approved" as const) : sign.status,
        })),
    });
    const { length } = BUNDLED_COURSE.signs;
    expect(reviewAnswer(course(0))).toBe("Not yet.");
    expect(reviewAnswer(course(3))).toBe(`A fluent signer approved 3 of ${length} signs.`);
    expect(reviewAnswer(course(length))).toMatch(/^Yes/);
});
