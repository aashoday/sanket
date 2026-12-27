import type { SupabaseClient } from "@supabase/supabase-js";

import type { Status } from "@/lib/maintainer/review";

export type Sign = {
    slug: string;
    word: string;
    include_class: string | null;
    practice: boolean;
    steps: string[];
    clip_version: number | null;
    regional_note: string | null;
    status: Status;
    reviewer: string | null;
    updated_at: string;
    lesson_signs: { lessons: { title: string } }[];
};

// Columns by name: `*` is refused, because `reviewer_id` is not readable.
const COLUMNS =
    "slug,word,include_class,practice,steps,clip_version,regional_note,status,reviewer,updated_at,lesson_signs(lessons(title))";

/** Null when the signs could not be read. */
export async function readSigns(client: SupabaseClient): Promise<Sign[] | null> {
    try {
        const { data, error } = await client.from("signs").select(COLUMNS).order("slug");
        return error ? null : (data as unknown as Sign[]);
    } catch {
        return null;
    }
}
