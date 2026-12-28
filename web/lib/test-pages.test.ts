// The /dev and /spike pages must not be public.
import { readdirSync } from "node:fs";
import { expect, test } from "vitest";

test("/dev and /spike have no public page", () => {
    const files = readdirSync("app", { recursive: true, encoding: "utf8" });
    const open = files.filter((file) => {
        // Route groups "(name)" and slots "@name" are not part of the address.
        const [first] = file.split(/[\\/]/).filter((part) => !/^[(@]/.test(part));
        return /(^|[\\/])(page|route)\.tsx?$/.test(file) && ["dev", "spike"].includes(first);
    });
    expect(open).toEqual([]);
});
