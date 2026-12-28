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
        expect(headers["Content-Security-Policy-Report-Only"]).toBe(
            contentPolicy({ supabase: "https://abc.supabase.co" }),
        );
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

    it("allows eval only in development", () => {
        expect(contentPolicy({})).not.toContain("'unsafe-eval'");
        expect(contentPolicy({ development: true })).toContain("'unsafe-eval'");
    });
});

it("gets zod only from lib/zod.ts, which turns off its eval", () => {
    const direct = ["app", "components", "lib"].flatMap((folder) =>
        readdirSync(folder, { recursive: true, encoding: "utf8" })
            .filter((file) => /(?<!\.test)\.tsx?$/.test(file))
            .map((file) => join(folder, file))
            .filter((file) => /import \{[^}]*\} from "zod"/.test(readFileSync(file, "utf8"))),
    );
    expect(direct).toEqual([join("lib", "zod.ts")]);
});
