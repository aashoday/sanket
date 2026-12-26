import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/**
 * The Supabase client of the maintainer area. It keeps the session in the browser
 * (docs/web/supabase.md, section 14). Learner code must not import it: they read the course
 * with `lib/content/client.ts`, which has no session.
 *
 * It is null if Supabase is not set up, or if the key is not a publishable key. All callers
 * get the same client, so that there is only one session.
 */
export function getLoginClient(): SupabaseClient | null {
    if (client) return client;
    // Written out in full, so that Next.js puts the public values into the browser build.
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key?.startsWith("sb_publishable_")) return null;
    client = createClient(url, key, {
        // There are no sign-in links, so nothing is read from the address of the page.
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    });
    return client;
}
