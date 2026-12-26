import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const web = fileURLToPath(new URL("../..", import.meta.url));

/** The only folders whose code may import sign-in code. */
const MAINTAINER_FOLDERS = ["app/(site)/maintainer/", "components/maintainer/", "lib/maintainer/"];

const IMPORTS_SIGN_IN_CODE = /(?:from\s+|import\s*\(?\s*)["'][^"']*maintainer\//;

it("keeps sign-in code out of the learner code", () => {
    const offenders = ["app", "components", "lib"]
        .flatMap((folder) =>
            readdirSync(join(web, folder), { recursive: true, encoding: "utf8" }).map((file) =>
                join(folder, file),
            ),
        )
        .map((file) => relative(web, join(web, file)).split(sep).join("/"))
        .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
        .filter((file) => !MAINTAINER_FOLDERS.some((folder) => file.startsWith(folder)))
        .filter((file) => IMPORTS_SIGN_IN_CODE.test(readFileSync(join(web, file), "utf8")));
    expect(offenders).toEqual([]);
});
