import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import FILES from "@/lib/practice/checker-files.json";
import { getFiles } from "./checker-files.mjs";
import { versioned } from "@/lib/practice/address.mjs";

const sha256 = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
const URL_ = "https://example.org/model.task";
const model = { file: "models/model.task", sha256: sha256("model"), from: URL_ };

let root: string;
const quiet = () => {};
const path = () => join(root, "public", versioned(model.file, [model]));
const answers = (...bodies: (string | null)[]) => {
    const fetch = vi.fn(async () => {
        const body = bodies.shift() ?? null;
        return new Response(body, { status: body === null ? 404 : 200 });
    });
    vi.stubGlobal("fetch", fetch);
    return fetch;
};

beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "checker-"));
});
afterEach(() => {
    vi.unstubAllGlobals();
    rmSync(root, { recursive: true });
});

it("downloads a file, and copies one from node_modules", async () => {
    answers("model");
    writeFileSync(join(root, "runtime.wasm"), "wasm");
    const copy = { file: "wasm/runtime.wasm", sha256: sha256("wasm"), from: "runtime.wasm" };
    await getFiles([model, copy], root, quiet);
    expect(readFileSync(path(), "utf8")).toBe("model");
    expect(readFileSync(join(root, "public", versioned(copy.file, [copy])), "utf8")).toBe("wasm");
});

it("keeps a file that is right, and replaces one that is not", async () => {
    const fetch = answers("model", "model");
    await getFiles([model], root, quiet);
    await getFiles([model], root, quiet);
    expect(fetch).toHaveBeenCalledTimes(1);
    writeFileSync(path(), "damaged");
    await getFiles([model], root, quiet);
    expect(readFileSync(path(), "utf8")).toBe("model");
});

it("refuses a file with another SHA-256, and does not save it", async () => {
    answers("something else");
    await expect(getFiles([model], root, quiet)).rejects.toThrow("SHA-256");
    expect(existsSync(path())).toBe(false);
});

it("says which address does not have the file", async () => {
    answers(null);
    await expect(getFiles([model], root, quiet)).rejects.toThrow(`${URL_} answered 404`);
});

it("knows the runtimes that package-lock.json installs", () => {
    // After an update of a package, change its bytes and its SHA-256 in checker-files.json.
    const copies = FILES.filter(({ from }) => from.startsWith("node_modules/"));
    expect(copies).toHaveLength(4);
    for (const { file, bytes, sha256: expected, from } of copies) {
        const data = readFileSync(from);
        expect([file, data.length, sha256(data)]).toEqual([file, bytes, expected]);
    }
});

it("takes fixed versions, never the latest", () => {
    for (const { from } of FILES) expect(from).not.toContain("latest");
});

it("gives a changed file a new address", () => {
    const changed = { ...model, sha256: sha256("new model") };
    expect(versioned(model.file, [model])).not.toBe(versioned(changed.file, [changed]));
    expect(versioned("models/other.task", [model])).toBe("models/other.task");
});
