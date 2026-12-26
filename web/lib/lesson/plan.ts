import { offeredInPractice } from "@/lib/content/rules";
import type { Lesson, Sign } from "@/lib/content/schema";
import { shuffle, type Random } from "@/lib/lesson/random";

/** Every lesson has this many exercises (docs/web/design.md, "Learn"). */
export const EXERCISES_PER_LESSON = 8;
/** A lesson has 4 to 6 signs. */
export const MIN_SIGNS = 4;
export const MAX_SIGNS = 6;
/** A choice exercise shows this many options: the right one and 3 wrong ones. */
export const OPTIONS = 4;
/** "Match the pairs" has this many pairs. */
export const PAIRS = 3;
/** At most this many "Sign it yourself" exercises in a lesson. */
export const MAX_PRACTICE = 2;

/** 1 "Which sign is this?": watch one clip, choose the word. */
export type WhichSign = { kind: "which-sign"; sign: string; options: string[] };
/** 2 "Which clip shows the word?": read the word, choose the clip. */
export type WhichClip = { kind: "which-clip"; sign: string; options: string[] };
/** 3 "Match the pairs": the clips and the words, each in its own random order. */
export type MatchPairs = { kind: "match"; signs: string[]; clips: string[]; words: string[] };
/** 4 "Sign it yourself": copy the avatar to the camera. It can be skipped. */
export type SignIt = { kind: "sign-it"; sign: string };

export type Exercise = WhichSign | WhichClip | MatchPairs | SignIt;

export type LessonPlan = {
    lessonId: string;
    /** The signs of the lesson, in the lesson's order. */
    signs: string[];
    /** The 8 exercises, in order. */
    exercises: Exercise[];
    /**
     * The extra question for each sign, used when the learner misses it: a "Which sign is
     * this?" with its own options. It is made here, so that running the lesson needs no random.
     */
    repeats: Record<string, WhichSign>;
};

/** The signs of an exercise. */
export function signsOf(exercise: Exercise): string[] {
    return exercise.kind === "match" ? exercise.signs : [exercise.sign];
}

/** The right sign and 3 other signs of the lesson, in a random order. */
function options(sign: string, lessonSigns: readonly string[], random: Random): string[] {
    const wrong = shuffle(
        lessonSigns.filter((other) => other !== sign),
        random,
    ).slice(0, OPTIONS - 1);
    return shuffle([sign, ...wrong], random);
}

/**
 * Plans the 8 exercises of a lesson.
 *
 * The mix (docs/web/lesson-engine.md): 1 "Match the pairs", up to 2 "Sign it yourself" (only
 * for signs where `offeredInPractice` is true), and the rest split between "Which sign is
 * this?" and "Which clip shows the word?", which come first. Every sign of the lesson is in
 * at least one exercise.
 *
 * `signs` must hold every sign of the lesson. It throws a RangeError for a lesson that is not
 * 4 to 6 different signs, or a sign that is missing: that is a content error, which
 * `validateContent` should have caught.
 */
export function planLesson(lesson: Lesson, signs: readonly Sign[], random: Random): LessonPlan {
    const slugs = lesson.signs;
    if (slugs.length < MIN_SIGNS || slugs.length > MAX_SIGNS) {
        throw new RangeError(
            `Lesson "${lesson.id}" has ${slugs.length} signs. A lesson has ${MIN_SIGNS} to ${MAX_SIGNS}.`,
        );
    }
    if (new Set(slugs).size !== slugs.length) {
        throw new RangeError(`Lesson "${lesson.id}" has the same sign twice.`);
    }
    const bySlug = new Map(signs.map((sign) => [sign.slug, sign]));
    const lessonSigns = slugs.map((slug) => {
        const sign = bySlug.get(slug);
        if (!sign) throw new RangeError(`Lesson "${lesson.id}" uses "${slug}", which is missing.`);
        return sign;
    });

    const offered = shuffle(
        lessonSigns.filter(offeredInPractice).map((sign) => sign.slug),
        random,
    );
    const practiceCount = Math.min(offered.length, MAX_PRACTICE);
    const choiceCount = EXERCISES_PER_LESSON - 1 - practiceCount;

    // The choice exercises go through the signs in a random order, so each sign comes up once
    // before any comes up twice. Signs left over (only when there are more signs than choice
    // exercises) go into the match first.
    const order = shuffle(slugs, random);
    const choiceSigns = Array.from({ length: choiceCount }, (_, i) => order[i % order.length]);
    const leftOver = order.slice(choiceCount);
    const others = shuffle(
        slugs.filter((slug) => !leftOver.includes(slug)),
        random,
    );
    const matchSigns = [...leftOver, ...others].slice(0, PAIRS);
    const match: MatchPairs = {
        kind: "match",
        signs: matchSigns,
        clips: shuffle(matchSigns, random),
        words: shuffle(matchSigns, random),
    };

    // Which sign, which clip, which sign, and so on. The match is 4th. "Sign it yourself"
    // comes late: 6th and 8th.
    const exercises: Exercise[] = choiceSigns.map((sign, i) =>
        i % 2 === 0
            ? { kind: "which-sign", sign, options: options(sign, slugs, random) }
            : { kind: "which-clip", sign, options: options(sign, slugs, random) },
    );
    exercises.splice(3, 0, match);

    // A Practice sign that is not in the exercise just before or just after, when there is
    // one, so that "Sign it yourself" does not repeat the question next to it.
    const used: string[] = [];
    const pick = (...neighbours: (Exercise | undefined)[]) => {
        const near = new Set(neighbours.flatMap((n) => (n ? signsOf(n) : [])));
        const free = offered.filter((sign) => !used.includes(sign));
        const sign = free.find((candidate) => !near.has(candidate)) ?? free[0];
        used.push(sign);
        return { kind: "sign-it", sign } as SignIt;
    };
    if (practiceCount > 0) exercises.splice(5, 0, pick(exercises[4], exercises[5]));
    if (practiceCount > 1) exercises.push(pick(exercises[exercises.length - 1]));

    const repeats = Object.fromEntries(
        slugs.map((sign) => [
            sign,
            { kind: "which-sign", sign, options: options(sign, slugs, random) } as WhichSign,
        ]),
    );
    return { lessonId: lesson.id, signs: [...slugs], exercises, repeats };
}
