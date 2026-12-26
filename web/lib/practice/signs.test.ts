import { describe, expect, it } from "vitest";

import course from "@/content/course.json";
import classes from "@/lib/classes.json";
import { contentSchema } from "@/lib/content/schema";

import { findSigns, nearestSign, practiceSign, practiceUnits } from "./signs";

const content = contentSchema.parse(course);
const units = practiceUnits(content);
const signs = units.flatMap((unit) => unit.signs);
const words = (search: string) =>
    findSigns(units, search).flatMap((unit) => unit.signs.map(({ word }) => word));

describe("the signs of Practice", () => {
    it("are the 33 signs that Practice offers, and the model knows each one", () => {
        expect(signs).toHaveLength(33);
        for (const { includeClass } of signs) expect(classes).toContain(includeClass);
        for (const word of ["Mother", "Father", "Brother", "Sister", "Baby", "Yellow", "Orange"]) {
            expect(signs.map((sign) => sign.word)).not.toContain(word);
        }
    });

    it("leave out a sign without a class of the model", () => {
        expect(practiceSign({ ...content.signs[0], includeClass: null })).toBeNull();
    });

    it("are found by a part of the word, in small or capital letters", () => {
        expect(words("  GOOD m")).toEqual(["Good morning"]);
        expect(words("")).toHaveLength(33);
        expect(words("zzz")).toEqual([]);
    });

    it.each([
        ["thnk", "Thank you"],
        ["helo", "Hello"],
        ["mornin g", "Good morning"],
    ])("suggest a sign for %s", (search, word) => {
        expect(nearestSign(signs, search)?.word).toBe(word);
    });

    it.each(["", "z", "xylophone"])("suggest nothing for %j", (search) => {
        expect(nearestSign(signs, search)).toBeUndefined();
    });
});
