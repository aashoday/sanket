// Prints the SQL that puts the course in Supabase (docs/web/supabase.md, section 14).
// It connects to nothing and needs no key.
//
//     node scripts/seed-sql.mjs [course file] > seed-course.sql
//
// The default file is content/course.json. If the course is not valid, it prints the errors, no
// SQL, and the exit code is 1.
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";

const web = new URL("../", import.meta.url);

// Node runs TypeScript, but it does not know the "@/" paths of tsconfig.json.
registerHooks({
    resolve(specifier, context, next) {
        if (!specifier.startsWith("@/")) return next(specifier, context);
        const url = new URL(specifier.slice(2), web);
        if (url.pathname.endsWith(".json")) {
            return { ...next(url.href, context), importAttributes: { type: "json" } };
        }
        return { ...next(`${url.href}.ts`, context), format: "module-typescript" };
    },
});

function fail(message) {
    console.error(message);
    process.exit(1);
}

const args = process.argv.slice(2);
if (args.includes("--help") || args.includes("-h")) {
    console.log("Usage: node scripts/seed-sql.mjs [course file] > seed-course.sql");
    process.exit(0);
}
if (args.length > 1) fail("Give one course file at most.");

const { seedSql } = await import("@/lib/content/seed");
const file = args[0] ?? fileURLToPath(new URL("content/course.json", web));

let course;
try {
    course = JSON.parse(readFileSync(file, "utf8"));
} catch (error) {
    fail(`Could not read ${file}: ${error.message}`);
}

const result = seedSql(course);
if (!result.ok) {
    fail(
        [
            `The course is not valid: ${file}`,
            ...result.errors.map((error) => `- ${error.path}: ${error.message}`),
        ].join("\n"),
    );
}
process.stdout.write(result.sql);
