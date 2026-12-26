import { afterEach, expect, it, vi } from "vitest";

afterEach(() => vi.unstubAllEnvs());

/** The header rules of the site, built with the given Supabase address. */
async function headerRules(supabaseUrl: string) {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", supabaseUrl);
    const { default: config } = await import("@/next.config");
    return config.headers?.();
}

// MediaPipe sends usage data to Google once a minute. Privacy says that this site stops it.
it("lets only the maintainer area connect to another site, which is Supabase", async () => {
    expect(await headerRules("https://example.supabase.co/")).toEqual([
        {
            source: "/:path*",
            headers: [
                { key: "Permissions-Policy", value: "camera=(self)" },
                { key: "Content-Security-Policy", value: "connect-src 'self'" },
            ],
        },
        {
            source: "/maintainer/:path*",
            headers: [
                {
                    key: "Content-Security-Policy",
                    value: "connect-src 'self' https://example.supabase.co",
                },
            ],
        },
    ]);
});
