import type { Lesson, Sign } from "@/lib/content/schema";

/** Lessons and signs for the lesson tests. */

/** A sign for tests. By default it is offered in Practice. */
export function makeSign(slug: string, change: Partial<Sign> = {}): Sign {
    return {
        slug,
        word: slug,
        includeClass: `1. ${slug}`,
        practice: true,
        steps: [],
        clip: null,
        regionalNote: null,
        status: "draft",
        reviewer: null,
        updated: "2026-12-20",
        ...change,
    };
}

export function makeLesson(count: number, change: (slug: string) => Partial<Sign> = () => ({})) {
    const signs = Array.from({ length: count }, (_, i) =>
        makeSign(`sign-${i}`, change(`sign-${i}`)),
    );
    const lesson: Lesson = {
        id: `lesson-${count}`,
        title: "Test",
        signs: signs.map((s) => s.slug),
    };
    return { lesson, signs };
}
