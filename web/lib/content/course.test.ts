import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import course from "@/content/course.json";
import classes from "@/lib/classes.json";
import { validateContent } from "@/lib/content/rules";

const curriculum = readFileSync(resolve(process.cwd(), "../docs/web/curriculum.md"), "utf8");

function cells(line: string): string[] {
    return line
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.trim());
}

function curriculumRows() {
    const lines = curriculum.split(/\r?\n/);
    const tableStart = lines.findIndex((line) => line.startsWith("| # |"));

    if (tableStart === -1) {
        throw new Error("Could not find the Signs table in curriculum.md");
    }

    return lines
        .slice(tableStart + 2)
        .filter((line) => /^\|\s*\d+\s*\|/.test(line))
        .map((line) => {
            const [, word, slug, includeClass, , unit, lesson, , practice] = cells(line);

            return {
                word,
                slug,
                includeClass,
                unit: Number(unit),
                lesson: Number(lesson),
                practice: practice === "yes",
            };
        });
}

function curriculumUnits() {
    const plan = curriculum.split("## How we choose Practice signs")[0];

    return plan
        .split(/\r?\n/)
        .filter((line) => /^\|\s*[1-4]\s*\|/.test(line))
        .map((line) => {
            const [id, title] = cells(line);
            return { id: Number(id), title };
        });
}

describe("course content", () => {
    const rows = curriculumRows();
    const units = curriculumUnits();

    it("passes content validation", () => {
        expect(validateContent(course)).toEqual([]);
    });

    it("contains all curriculum signs in the correct order", () => {
        expect(course.signs.map((sign) => sign.slug)).toEqual(rows.map((row) => row.slug));
    });

    it("matches the words and INCLUDE classes in the curriculum", () => {
        expect(
            course.signs.map(({ word, includeClass }) => ({
                word,
                includeClass,
            })),
        ).toEqual(
            rows.map(({ word, includeClass }) => ({
                word,
                includeClass,
            })),
        );
    });

    it("uses INCLUDE classes that exist in classes.json", () => {
        for (const sign of course.signs) {
            expect(classes).toContain(sign.includeClass);
        }
    });

    it("matches the Practice flags in the curriculum", () => {
        expect(course.signs.map((sign) => sign.practice)).toEqual(rows.map((row) => row.practice));
    });

    it("matches the four units and their lesson order", () => {
        expect(course.units).toHaveLength(units.length);

        for (const unit of units) {
            const expectedLessons = [1, 2].map((lesson) => `${unit.title.toLowerCase()}-${lesson}`);

            const actualUnit = course.units[unit.id - 1];

            expect(actualUnit.id).toBe(unit.title.toLowerCase());
            expect(actualUnit.title).toBe(unit.title);
            expect(actualUnit.lessons).toEqual(expectedLessons);
        }
    });

    it("matches the signs assigned to every lesson", () => {
        for (const unit of units) {
            for (const lessonNumber of [1, 2]) {
                const lessonId = `${unit.title.toLowerCase()}-${lessonNumber}`;

                const expectedSigns = rows
                    .filter((row) => row.unit === unit.id && row.lesson === lessonNumber)
                    .map((row) => row.slug);

                const actualLesson = course.lessons.find((lesson) => lesson.id === lessonId);

                expect(actualLesson).toBeDefined();
                expect(actualLesson?.signs).toEqual(expectedSigns);
            }
        }
    });

    it("keeps all signs in draft until signer review", () => {
        for (const sign of course.signs) {
            expect(sign.status).toBe("draft");
            expect(sign.reviewer).toBeNull();
            expect(sign.clip).toBeNull();
            expect(sign.steps).toEqual([]);
        }
    });
});
