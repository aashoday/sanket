import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { FIRST_SIGNS } from "./first-signs";

it("matches the curriculum", () => {
    const rows = readFileSync(new URL("../../docs/web/curriculum.md", import.meta.url), "utf8")
        .split("\n")
        .filter((line) => /^\| \d+ \| [^|]+ \| [a-z-]+ \|/.test(line))
        .map((line) => line.split("|").map((cell) => cell.trim()));
    const listed = FIRST_SIGNS.flatMap(({ signs }, unit) =>
        signs.map((sign) => `${unit + 1} ${sign.toLowerCase()}`),
    );
    expect(listed).toHaveLength(40);
    expect(listed).toEqual(rows.map((cells) => `${cells[6]} ${cells[2].toLowerCase()}`));
});
