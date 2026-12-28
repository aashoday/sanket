// The /dev and /spike pages must not be public.
import { readdirSync } from "node:fs";
import { expect, test } from "vitest";

test.each(["app/dev", "app/spike"])("%s has no public page", (folder) => {
    const files = readdirSync(folder, { recursive: true, encoding: "utf8" });
    const open = files.filter((file) => /(^|[\\/])(page|route)\.tsx?$/.test(file));
    expect(open).toEqual([]);
});
