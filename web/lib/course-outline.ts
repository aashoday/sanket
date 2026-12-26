import { FIRST_SIGNS } from "@/lib/first-signs";

/**
 * The units, lesson ids and sign slugs that Progress and the badges need. It is made from the
 * words in `first-signs.ts` until `content/course.json` (#193) is merged. A test checks it against
 * docs/web/curriculum.md. Then read them from that file here.
 */
export const COURSE_UNITS = FIRST_SIGNS.map(({ unit, colour, signs }) => {
    const id = unit.toLowerCase();
    return {
        id,
        title: unit,
        colour,
        // Each unit has 2 lessons.
        lessons: [`${id}-1`, `${id}-2`],
        signs: signs.map((word) => word.toLowerCase().replaceAll(" ", "-")),
    };
});

export const SIGN_COUNT = COURSE_UNITS.reduce((total, { signs }) => total + signs.length, 0);
