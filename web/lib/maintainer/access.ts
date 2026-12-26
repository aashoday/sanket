import type { SupabaseClient } from "@supabase/supabase-js";

import { rolesOf, type Role } from "@/lib/maintainer/roles";

/** What a visitor of the maintainer area may see. */
export type Access =
    | { kind: "loading" }
    | { kind: "not-set-up" }
    | { kind: "signed-out" }
    | { kind: "not-on-team" }
    | { kind: "allowed"; roles: Role[] }
    | { kind: "error" };

/** Reads the person's own `team` row. The database lets them read no other row. */
export async function readAccess(client: SupabaseClient, userId: string): Promise<Access> {
    try {
        const { data, error } = await client
            .from("team")
            .select("is_maintainer,is_signer")
            .eq("user_id", userId)
            .maybeSingle();
        if (error) return { kind: "error" };
        const roles = rolesOf(data);
        return roles.length > 0 ? { kind: "allowed", roles } : { kind: "not-on-team" };
    } catch {
        return { kind: "error" };
    }
}
