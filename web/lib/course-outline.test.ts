import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { COURSE_UNITS, SIGN_COUNT } from "./course-outline";

it("has the slugs and lessons of the curriculum", () => {
    const rows = readFileSync(new URL("../../docs/web/curriculum.md", import.meta.url), "utf8")
        .split("\n")
        .filter((line) => /^\| \d+ \| [^|]+ \| [a-z-]+ \|/.test(line))
        .map((line) => line.split("|").map((cell) => cell.trim()));
    const slugs = COURSE_UNITS.flatMap(({ signs }, unit) => signs.map((s) => `${unit + 1} ${s}`));
    expect(SIGN_COUNT).toBe(40);
    expect(slugs).toEqual(rows.map((cells) => `${cells[6]} ${cells[3]}`));
    COURSE_UNITS.forEach(({ lessons }, unit) => {
        const numbers = new Set(rows.filter((row) => +row[6] === unit + 1).map((row) => row[7]));
        expect(lessons.map((id) => id.split("-")[1])).toEqual([...numbers]);
    });
});
