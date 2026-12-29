import { expect, it } from "vitest";
import { COURSE_UNITS, courseOutline, lessonReady, SIGN_COUNT } from "./course-outline";
import { courseWithClips, unitsWithClips } from "./fixtures/course";

// lib/content/course.test.ts checks course.json against docs/web/curriculum.md.
it("holds the 4 units, 8 lessons and 40 signs of the course, in order", () => {
    expect(COURSE_UNITS.map(({ title, colour }) => `${title} ${colour}`)).toEqual([
        "Greetings yellow",
        "Family teal",
        "Colours mint",
        "Days blue",
    ]);
    expect(COURSE_UNITS.flatMap(({ lessons }) => lessons)).toHaveLength(8);
    expect(SIGN_COUNT).toBe(40);
    expect(COURSE_UNITS[0].lessons[0].signs[1]).toEqual({
        slug: "how-are-you",
        word: "How are you",
    });
});

it("counts a sign once in its unit, and uses the colours again after the fourth unit", () => {
    const outline = courseOutline({
        units: [1, 2, 3, 4, 5].map((n) => ({
            id: `u${n}`,
            title: `Unit ${n}`,
            lessons: ["a", "b"],
        })),
        lessons: [
            { id: "a", title: "A", signs: ["red", "blue"] },
            { id: "b", title: "B", signs: ["blue"] },
        ],
        signs: [
            { slug: "red", word: "Red", clip: null },
            { slug: "blue", word: "Blue", clip: null },
        ],
    });
    expect(outline[0].signs.map(({ slug }) => slug)).toEqual(["red", "blue"]);
    expect(outline[0].lessons[1].signs).toHaveLength(1);
    expect(outline[4].colour).toBe("yellow");
});

it("opens a lesson only when all its signs have clips", () => {
    const ready = (units: typeof COURSE_UNITS) =>
        units.flatMap(({ lessons }) => lessons.filter((l) => l.ready).map(({ id }) => id));
    expect(ready(COURSE_UNITS)).toEqual([]);
    expect(ready(unitsWithClips(["greetings-1", "days-2"]))).toEqual(["greetings-1", "days-2"]);

    const { lessons, signs } = courseWithClips();
    const [first] = lessons;
    expect(lessonReady(first, signs)).toBe(true);
    const oneMissing = signs.map((s) => (s.slug === first.signs[2] ? { ...s, clip: null } : s));
    expect(lessonReady(first, oneMissing)).toBe(false);
    // The lesson engine needs 4 to 6 signs that exist.
    expect(lessonReady({ signs: first.signs.slice(0, 3) }, signs)).toBe(false);
    expect(lessonReady({ signs: [...first.signs, "no-such-sign"] }, signs)).toBe(false);
});
