import { expect, it } from "vitest";
import { COURSE_UNITS, courseOutline, SIGN_COUNT } from "./course-outline";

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
            { slug: "red", word: "Red" },
            { slug: "blue", word: "Blue" },
        ],
    });
    expect(outline[0].signs.map(({ slug }) => slug)).toEqual(["red", "blue"]);
    expect(outline[0].lessons[1].signs).toHaveLength(1);
    expect(outline[4].colour).toBe("yellow");
});
