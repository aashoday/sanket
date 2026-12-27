import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** A fresh copy of the module, so that no test gets the client of another one. */
async function load(url: string, key: string) {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", url);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", key);
    const { getLoginClient } = await import("@/lib/maintainer/client");
    return getLoginClient;
}

beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllEnvs());

describe("getLoginClient", () => {
    it.each([
        ["no URL", "", "sb_publishable_test"],
        ["no key", "http://127.0.0.1:54321", ""],
        ["a secret key", "http://127.0.0.1:54321", "sb_secret_test"],
    ])("gives null with %s", async (_name, url, key) => {
        expect((await load(url, key))()).toBeNull();
    });

    it("gives the same client every time", async () => {
        const getLoginClient = await load("http://127.0.0.1:54321", "sb_publishable_test");
        const first = getLoginClient();
        expect(first).not.toBeNull();
        expect(getLoginClient()).toBe(first);
        await first?.auth.stopAutoRefresh();
    });
});
