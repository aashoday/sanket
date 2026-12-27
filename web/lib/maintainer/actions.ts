import type { SupabaseClient } from "@supabase/supabase-js";

import { errorText, type Action } from "@/lib/maintainer/review";
import type { Sign } from "@/lib/maintainer/signs";

/** Calls one review function. Returns the error text, or null on success. */
export async function runAction(
    client: SupabaseClient,
    action: Action,
    sign: Sign,
    note: string,
): Promise<string | null> {
    const args = {
        request_review: { p_slug: sign.slug },
        // The exact text from the API: a Date would lose precision.
        approve_sign: { p_slug: sign.slug, p_updated_at: sign.updated_at },
        return_to_draft: { p_slug: sign.slug, p_note: note.trim() || null },
    }[action];
    try {
        const { error } = await client.rpc(action, args);
        return error ? errorText(error) : null;
    } catch {
        return errorText({});
    }
}
