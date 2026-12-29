import { BUNDLED_COURSE } from "@/lib/content/client";
import type { Content } from "@/lib/content/schema";
import { courseOutline, type OutlineUnit } from "@/lib/course-outline";

/** For tests: the bundled course, with clips for every sign of these lessons. Without `ids`, all. */
export function courseWithClips(ids?: readonly string[]): Content {
    const slugs = new Set(
        BUNDLED_COURSE.lessons
            .filter(({ id }) => !ids || ids.includes(id))
            .flatMap(({ signs }) => signs),
    );
    return {
        ...BUNDLED_COURSE,
        signs: BUNDLED_COURSE.signs.map((sign) => ({
            ...sign,
            clip: slugs.has(sign.slug) ? { file: `${sign.slug}.glb`, version: 1 } : null,
        })),
    };
}

export const unitsWithClips = (ids?: readonly string[]): OutlineUnit[] =>
    courseOutline(courseWithClips(ids));
