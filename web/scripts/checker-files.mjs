// Puts the files of the sign checker in public/ (docs/web/deploy.md, section 9). They are not in
// git. The list, with the SHA-256 of each file, is lib/practice/checker-files.json.
//
//     node scripts/checker-files.mjs            all files; an error stops it
//     node scripts/checker-files.mjs --build    the same on Vercel, and nothing on other computers
//
// A file that is already there and has the right SHA-256 stays. If a file is wrong or does not
// arrive, the exit code is 1, so Vercel keeps the last good site.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { versioned } from "../lib/practice/address.mjs";

const TIMEOUT_MS = 120_000;

const sha256 = (data) => createHash("sha256").update(data).digest("hex");

function read(path) {
    try {
        return readFileSync(path);
    } catch {
        return null;
    }
}

async function load(from, root) {
    if (!from.startsWith("https://")) return readFileSync(join(root, from));
    const response = await fetch(from, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) throw new Error(`${from} answered ${response.status}`);
    return Buffer.from(await response.arrayBuffer());
}

/** Gets the files that are missing or wrong. `root` is the folder web/. */
export async function getFiles(files, root, log = console.log) {
    await Promise.all(
        files.map(async ({ file, sha256: expected, from }) => {
            const path = join(root, "public", versioned(file, files));
            const old = read(path);
            if (old && sha256(old) === expected) return log(`ok   ${file}`);
            const data = await load(from, root);
            const found = sha256(data);
            if (found !== expected) {
                throw new Error(`${file} has the SHA-256 ${found}, not ${expected}`);
            }
            mkdirSync(dirname(path), { recursive: true });
            // A build that stops in the middle must not leave half a file.
            writeFileSync(`${path}.part`, data);
            renameSync(`${path}.part`, path);
            log(`new  ${file}`);
        }),
    );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const args = process.argv.slice(2);
    if (args.includes("--help") || args.includes("-h")) {
        console.log("Usage: node scripts/checker-files.mjs [--build]");
    } else if (!args.includes("--build") || process.env.VERCEL) {
        const web = fileURLToPath(new URL("../", import.meta.url));
        try {
            for (const list of [
                "lib/practice/checker-files.json",
                "lib/avatar/avatar-files.json",
            ]) {
                await getFiles(JSON.parse(readFileSync(join(web, list), "utf8")), web);
            }
        } catch (error) {
            console.error(`The files of the sign checker are not complete: ${error.message}`);
            process.exitCode = 1;
        }
    }
}
