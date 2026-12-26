import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

import { readAccess } from "@/lib/maintainer/access";

/** A client that answers every query with the given result. */
function clientWith(result: { data: unknown; error: unknown }) {
    const query = {
        select: () => query,
        eq: () => query,
        maybeSingle: async () => result,
    };
    return { from: () => query } as unknown as SupabaseClient;
}

describe("readAccess", () => {
    it("allows a person with a role", async () => {
        const data = { is_maintainer: false, is_signer: true };
        expect(await readAccess(clientWith({ data, error: null }), "id")).toEqual({
            kind: "allowed",
            roles: ["signer"],
        });
    });

    it("refuses a person without a team row", async () => {
        const result = await readAccess(clientWith({ data: null, error: null }), "id");
        expect(result).toEqual({ kind: "not-on-team" });
    });

    it("reports a failed read", async () => {
        const result = await readAccess(clientWith({ data: null, error: {} }), "id");
        expect(result).toEqual({ kind: "error" });
    });
    it("reports a read that throws", async () => {
        const client = {
            from: () => {
                throw new Error("offline");
            },
        } as unknown as SupabaseClient;
        expect(await readAccess(client, "id")).toEqual({ kind: "error" });
    });
});
