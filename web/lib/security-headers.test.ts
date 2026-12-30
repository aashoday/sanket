import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import { contentPolicy } from "@/lib/security-headers";

afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
});

/** The rules of a policy: the name of each rule and its values. */
const rules = (policy: string) =>
    Object.fromEntries(
        policy.split("; ").map((rule) => {
            const [name, ...values] = rule.split(" ");
            return [name, values];
        }),
    );

/** The headers that next.config.ts gives to one `source`. */
async function headersOf(source: string) {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://abc.supabase.co");
    vi.resetModules();
    const { default: config } = await import("@/next.config");
    const found = (await config.headers?.())?.find((entry) => entry.source === source);
    return Object.fromEntries(found?.headers.map(({ key, value }) => [key, value]) ?? []);
}

describe("the headers of the site", () => {
    it("are on every page and file", async () => {
        const headers = await headersOf("/:path*");
        expect(headers).toMatchObject({
            "Permissions-Policy": "camera=(self)",
            "Referrer-Policy": "strict-origin-when-cross-origin",
            "X-Content-Type-Options": "nosniff",
            "X-Frame-Options": "DENY",
        });
        // Enforced, not only reported.
        expect(headers["Content-Security-Policy"]).toBe(
            contentPolicy({ supabase: "https://abc.supabase.co" }),
        );
        expect(headers).not.toHaveProperty("Content-Security-Policy-Report-Only");
    });

    it("tell search engines not to list the maintainer area, and only that", async () => {
        expect(await headersOf("/maintainer/:path*")).toEqual({
            "X-Robots-Tag": "noindex, nofollow",
        });
        expect(await headersOf("/:path*")).not.toHaveProperty("X-Robots-Tag");
    });
});

describe("the full policy", () => {
    it("has every rule", () => {
        expect(rules(contentPolicy({ supabase: "https://abc.supabase.co/" }))).toEqual({
            "default-src": ["'self'"],
            "script-src": ["'self'", "'unsafe-inline'", "'wasm-unsafe-eval'"],
            "script-src-attr": ["'none'"],
            "style-src": ["'self'", "'unsafe-inline'"],
            "img-src": ["'self'", "blob:"],
            "font-src": ["'self'"],
            "connect-src": ["'self'", "blob:", "https://abc.supabase.co"],
            "worker-src": ["'self'"],
            "object-src": ["'none'"],
            "base-uri": ["'self'"],
            "form-action": ["'self'"],
            "frame-ancestors": ["'none'"],
        });
    });

    it("allows a video from a blob: address only in development, for the test pages", () => {
        expect(rules(contentPolicy({ development: true }))["media-src"]).toEqual([
            "'self'",
            "blob:",
        ]);
        expect(rules(contentPolicy({}))).not.toHaveProperty("media-src");
    });

    it("allows eval only in development", () => {
        expect(contentPolicy({})).not.toContain("'unsafe-eval'");
        expect(contentPolicy({ development: true })).toContain("'unsafe-eval'");
    });
});

/** Finds each way to load zod itself. `import type` is fine: it is gone after the build. */
const LOADS_ZOD =
    /^\s*(?:import|export)\s+(?!type\b)(?:[^;]*?\bfrom\s*)?["']zod["'/]|\b(?:import|require)\(\s*["']zod["'/]/m;

it.each([
    'import { z } from "zod";',
    'import {\n    z,\n} from "zod";',
    'import * as z from "zod";',
    'import z from "zod";',
    'import "zod";',
    'import { z } from "zod/v4";',
    'export * from "zod";',
    'const { z } = await import("zod");',
])("the check for zod finds %j", (code) => {
    expect(code).toMatch(LOADS_ZOD);
});

it.each(['import type { ZodError } from "zod";', 'import { z } from "@/lib/zod";'])(
    "the check for zod allows %j",
    (code) => {
        expect(code).not.toMatch(LOADS_ZOD);
    },
);

it("gets zod only from lib/zod.ts, which turns off its eval", () => {
    const direct = ["app", "components", "lib"].flatMap((folder) =>
        readdirSync(folder, { recursive: true, encoding: "utf8" })
            .filter((file) => /(?<!\.test)\.tsx?$/.test(file))
            .map((file) => join(folder, file))
            .filter((file) => LOADS_ZOD.test(readFileSync(file, "utf8"))),
    );
    expect(direct).toEqual([join("lib", "zod.ts")]);
});
