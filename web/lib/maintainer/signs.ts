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

/** The API gives at most 1000 rows for each request. */
const PAGE = 1000;

/** Null when the signs could not be read. */
export async function readSigns(client: SupabaseClient): Promise<Sign[] | null> {
    const signs: Sign[] = [];
    try {
        for (let from = 0; ; from += PAGE) {
            const { data, error } = await client
                .from("signs")
                .select(COLUMNS)
                .order("slug")
                .range(from, from + PAGE - 1);
            if (error) return null;
            signs.push(...(data as unknown as Sign[]));
            if (data.length < PAGE) return signs;
        }
    } catch {
        return null;
    }
}
