import type { Content } from "@/lib/content/schema";
import { reviewChip } from "@/lib/content/rules";
import { courseOutline } from "@/lib/course-outline";

const and = (words: string[]) =>
    words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;

/** "Has a signer checked the signs?", from the course. */
export function reviewAnswer({ signs }: Pick<Content, "signs">): string {
    const reviewed = signs.filter((sign) => reviewChip(sign).reviewed).length;
    if (reviewed === 0) return "Not yet.";
    if (reviewed === signs.length) return "Yes, a fluent signer approved every sign.";
    return `A fluent signer approved ${reviewed} of ${signs.length} signs.`;
}

/** "What is ready today?", from the lessons that a learner can open. */
export function readyAnswer(content: Content, practiceReady: boolean): string {
    const units = courseOutline(content).map(({ title, lessons }) => {
        const ready = lessons.filter((lesson) => lesson.ready);
        return { title, ready, all: ready.length === lessons.length };
    });
    const open = units.filter(({ ready }) => ready.length > 0);
    const coming = units.filter(({ all }) => !all);
    const signs = new Set(open.flatMap(({ ready }) => ready.flatMap((lesson) => lesson.signs)));
    const parts = [
        open.length
            ? `${and(open.map(({ title }) => title))}: ${signs.size} signs.`
            : "The lessons are not ready yet.",
    ];
    if (open.length && coming.length) {
        parts.push(`More is coming in ${and(coming.map(({ title }) => title))}.`);
    }
    if (!practiceReady) parts.push("Practice is not ready yet.");
    return parts.join(" ");
}
