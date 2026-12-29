import course from "@/content/course.json";
import type { FeatherColour } from "@/components/feather";
import type { Content } from "@/lib/content/schema";
import { MAX_SIGNS, MIN_SIGNS } from "@/lib/lesson/plan";

export type OutlineSign = { slug: string; word: string };
export type OutlineLesson = {
    id: string;
    title: string;
    signs: OutlineSign[];
    /** False if a learner cannot open the lesson yet (`lessonReady`). */
    ready: boolean;
};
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
    signs: readonly (OutlineSign & Pick<Content["signs"][number], "clip">)[];
};

/**
 * A lesson is ready when every sign has its avatar clip, because each exercise scores what the
 * learner saw. The lesson engine also needs 4 to 6 signs that all exist.
 */
export function lessonReady(
    lesson: Pick<Content["lessons"][number], "signs">,
    signs: Source["signs"],
) {
    const { length } = lesson.signs;
    return (
        length >= MIN_SIGNS &&
        length <= MAX_SIGNS &&
        lesson.signs.every((slug) => signs.some((sign) => sign.slug === slug && sign.clip !== null))
    );
}

/** The units with their lessons and signs inside, in the order that the learner sees them. */
export function courseOutline({ units, lessons, signs }: Source): OutlineUnit[] {
    const words = new Map(signs.map(({ slug, word }) => [slug, { slug, word }]));
    const byId = new Map(
        lessons.map((lesson) => [
            lesson.id,
            {
                id: lesson.id,
                title: lesson.title,
                signs: lesson.signs.flatMap((slug) => words.get(slug) ?? []),
                ready: lessonReady(lesson, signs),
            },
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
 * browser: Home, Progress and the badges. It has no clips, so none of its lessons is ready. A page that must have the newest course uses
 * `getCourse` (lib/content/course-server.ts) on the server.
 */
export const UNITS = course.units;
export const COURSE_UNITS = courseOutline(course);
export const SIGN_COUNT = COURSE_UNITS.reduce((total, { signs }) => total + signs.length, 0);
