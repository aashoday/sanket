import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import { COURSE_UNITS } from "@/lib/course-outline";
import { lessonCard } from "./cards";

const LESSONS = COURSE_UNITS.flatMap(({ lessons }) => lessons);

it("gives every lesson of the course its own goal", () => {
    const goals = LESSONS.map((lesson) => lessonCard(lesson).goal);
    expect(new Set(goals).size).toBe(LESSONS.length);
    for (const { title } of LESSONS) expect(goals).not.toContain(title);
});

it("has a file for each picture, and the picture shows a sign of the lesson", () => {
    for (const lesson of LESSONS) {
        const { picture } = lessonCard(lesson);
        if (!picture) continue;
        const file = `../../public/signers/${picture.file}.webp`;
        expect(existsSync(resolve(import.meta.dirname, file))).toBe(true);
        const word = /“(.+)”/.exec(picture.alt)?.[1];
        expect(lesson.signs.map((sign) => sign.word)).toContain(word);
    }
});

it("uses the title of a lesson that it does not know", () => {
    expect(lessonCard({ id: "food-1", title: "Food 1" })).toEqual({ goal: "Food 1" });
});
