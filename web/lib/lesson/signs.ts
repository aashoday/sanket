import { clipUrl } from "@/lib/content/client";
import type { Sign } from "@/lib/content/schema";

/** What an exercise needs to know about one sign. */
export type LessonSign = {
    slug: string;
    word: string;
    steps: string[];
    /** The address of its avatar clip (`clipUrl`), or null if it has none yet. */
    clip: string | null;
    /** The name that the sign model uses, or null if the camera cannot check this sign. */
    includeClass: string | null;
};

/** A sign of the content, ready for an exercise. */
export function toLessonSign({ slug, word, steps, includeClass, clip }: Sign): LessonSign {
    return {
        slug,
        word,
        steps,
        includeClass,
        clip: clip ? clipUrl(slug, clip.version) : null,
    };
}
