import type { SupabaseClient } from "@supabase/supabase-js";

import { errorText } from "@/lib/maintainer/review";
import type { Sign } from "@/lib/maintainer/signs";

export type Changes = Partial<
    Pick<Sign, "word" | "steps" | "regional_note" | "practice" | "include_class" | "clip_version">
> & { clip_file?: string };

export const MAX_CLIP_BYTES = 5 * 1024 * 1024;

/** Returns the error text, or null on success. It does not overwrite a newer change. */
export async function saveSign(
    client: SupabaseClient,
    sign: Sign,
    changes: Changes,
): Promise<string | null> {
    try {
        const { data, error } = await client
            .from("signs")
            .update(changes)
            .eq("slug", sign.slug)
            .eq("updated_at", sign.updated_at)
            .select("slug");
        if (error) return errorText(error);
        return data.length > 0 ? null : "Not saved. The sign changed, or you are not allowed.";
    } catch {
        return errorText({});
    }
}

/** Uploads `clips/<slug>.glb`, then raises the clip version. Only for a draft. */
export async function uploadClip(
    client: SupabaseClient,
    sign: Sign,
    file: File,
): Promise<string | null> {
    if (sign.status !== "draft") return "Send the sign back to draft first.";
    if (file.size > MAX_CLIP_BYTES) return "The clip is larger than 5 MB.";
    const name = `${sign.slug}.glb`;
    try {
        const { error } = await client.storage
            .from("avatar")
            .upload(`clips/${name}`, file, { upsert: true, contentType: "model/gltf-binary" });
        if (error) return "Could not upload the clip. Check your role and connection.";
    } catch {
        return errorText({});
    }
    return saveSign(client, sign, {
        clip_file: name,
        clip_version: (sign.clip_version ?? 0) + 1,
    });
}
