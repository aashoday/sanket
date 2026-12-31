import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
});

async function connectRule(supabase: string) {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", supabase);
    vi.resetModules();
    const { default: config } = await import("@/next.config");
    const rules = await config.headers?.();
    expect(rules?.[0].source).toBe("/:path*");
    expect(rules?.[0].headers).toContainEqual({
        key: "Permissions-Policy",
        value: "camera=(self)",
    });
    const policy = rules?.[0].headers.find(({ key }) => key === "Content-Security-Policy")?.value;
    return policy?.split("; ").find((rule) => rule.startsWith("connect-src "));
}

// MediaPipe sends usage data to Google once a minute. Privacy says that this site stops it.
it("lets the browser connect only to this site, on every page and for every worker", async () => {
    expect(await connectRule("")).toBe("connect-src 'self' blob:");
});

it("adds only our Supabase project, for the avatar files", async () => {
    expect(await connectRule("https://abc.supabase.co/")).toBe(
        "connect-src 'self' blob: https://abc.supabase.co",
    );
});
