import course from "@/content/course.json";
import type { FeatherColour } from "@/components/feather";
import type { Content } from "@/lib/content/schema";

export type OutlineSign = { slug: string; word: string };
export type OutlineLesson = { id: string; title: string; signs: OutlineSign[] };
export type OutlineUnit = {
    id: string;
    title: string;
    /** The colour of the unit's feathers. */
    colour: FeatherColour;
    lessons: OutlineLesson[];
    /** The signs of all lessons, each one once. */
    signs: OutlineSign[];
};

/** The units take these colours in order, and start again after the last one. */
const COLOURS = ["yellow", "teal", "mint", "blue"] as const;

/** The part of the course that the outline needs. */
type Source = {
    units: Content["units"];
    lessons: Content["lessons"];
    signs: readonly OutlineSign[];
};

/** The units with their lessons and signs inside, in the order that the learner sees them. */
export function courseOutline({ units, lessons, signs }: Source): OutlineUnit[] {
    const words = new Map(signs.map(({ slug, word }) => [slug, { slug, word }]));
    const byId = new Map(
        lessons.map(({ id, title, signs: slugs }) => [
            id,
            { id, title, signs: slugs.flatMap((slug) => words.get(slug) ?? []) },
        ]),
    );
    return units.map((unit, i) => {
        const inUnit = unit.lessons.flatMap((id) => byId.get(id) ?? []);
        return {
            id: unit.id,
            title: unit.title,
            colour: COLOURS[i % COLOURS.length],
            lessons: inUnit,
            signs: [...new Set(inUnit.flatMap((lesson) => lesson.signs))],
        };
    });
}

/**
 * The course that comes with the site (`content/course.json`), for the parts that run in the
 * browser: Home, Progress and the badges. A page that must have the newest course uses
 * `getCourse` (lib/content/course-server.ts) on the server.
 */
export const UNITS = course.units;
export const COURSE_UNITS = courseOutline(course);
export const SIGN_COUNT = COURSE_UNITS.reduce((total, { signs }) => total + signs.length, 0);
