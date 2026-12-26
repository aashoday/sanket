import type { Content, Sign } from "@/lib/content/schema";
import { offeredInPractice, reviewChip } from "@/lib/content/rules";
import { courseOutline, type OutlineUnit } from "@/lib/course-outline";

/** What the Practice screens need to know about one sign. */
export type PracticeSign = {
    slug: string;
    word: string;
    /** The name that the sign model uses, like "48. Hello". */
    includeClass: string;
    /** "How to sign it", in short steps. */
    steps: string[];
    reviewed: boolean;
};

export type PracticeUnit = Pick<OutlineUnit, "id" | "title" | "colour"> & { signs: PracticeSign[] };

export function practiceSign(sign: Sign): PracticeSign | null {
    const { slug, word, includeClass, steps } = sign;
    if (!offeredInPractice(sign) || includeClass === null) return null;
    return { slug, word, includeClass, steps, reviewed: reviewChip(sign).reviewed };
}

/** The signs that Practice offers, in the units of the course. A unit without any is left out. */
export function practiceUnits(content: Content): PracticeUnit[] {
    const offered = new Map(
        content.signs.flatMap((sign) => {
            const item = practiceSign(sign);
            return item ? [[item.slug, item] as const] : [];
        }),
    );
    return courseOutline(content)
        .map(({ id, title, colour, signs }) => ({
            id,
            title,
            colour,
            signs: signs.flatMap(({ slug }) => offered.get(slug) ?? []),
        }))
        .filter(({ signs }) => signs.length > 0);
}

const plain = (text: string) => text.trim().toLowerCase();

/** The units with only the signs that match. A unit without a match is left out. */
export function findSigns(
    units: readonly PracticeUnit[],
    search: string,
    keep: (sign: PracticeSign) => boolean = () => true,
): PracticeUnit[] {
    const wanted = plain(search);
    return units
        .map((unit) => ({
            ...unit,
            signs: unit.signs.filter((sign) => plain(sign.word).includes(wanted) && keep(sign)),
        }))
        .filter(({ signs }) => signs.length > 0);
}

/** How many letters must change to turn `a` into `b`. */
function distance(a: string, b: string): number {
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i += 1) {
        const next = [i];
        for (let j = 1; j <= b.length; j += 1) {
            next[j] = Math.min(
                row[j] + 1,
                next[j - 1] + 1,
                row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
            );
        }
        row = next;
    }
    return row[b.length];
}

/** The sign that the learner probably meant, for a search with a small mistake in it. */
export function nearestSign(
    signs: readonly PracticeSign[],
    search: string,
): PracticeSign | undefined {
    const wanted = plain(search);
    // A word can have more than one part: "thnk" must find "Thank you".
    const far = (word: string) =>
        Math.min(...[plain(word), ...plain(word).split(" ")].map((part) => distance(wanted, part)));
    const [best] = signs
        .map((sign) => ({ sign, far: far(sign.word) }))
        .sort((a, b) => a.far - b.far);
    return best && best.far <= Math.min(2, wanted.length - 2) ? best.sign : undefined;
}
