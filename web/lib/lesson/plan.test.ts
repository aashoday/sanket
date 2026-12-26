import { describe, expect, it } from "vitest";

import course from "@/content/course.json";
import { offeredInPractice } from "@/lib/content/rules";
import { contentSchema } from "@/lib/content/schema";
import {
    EXERCISES_PER_LESSON,
    MAX_PRACTICE,
    OPTIONS,
    PAIRS,
    planLesson,
    signsOf,
    type Exercise,
} from "@/lib/lesson/plan";
import { seededRandom, shuffle } from "@/lib/lesson/random";
import { makeLesson } from "@/lib/lesson/testing";

const BUNDLED = contentSchema.parse(course);
const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
const SIZES = [4, 5, 6];
const cases = SIZES.flatMap((size) => SEEDS.map((seed) => [size, seed] as const));

const kinds = (exercises: Exercise[]) => exercises.map((exercise) => exercise.kind);

describe("planLesson", () => {
    it.each(cases)("gives 8 exercises that cover all %i signs (seed %i)", (size, seed) => {
        const { lesson, signs } = makeLesson(size);
        const plan = planLesson(lesson, signs, seededRandom(seed));

        expect(plan.exercises).toHaveLength(EXERCISES_PER_LESSON);
        const covered = new Set(plan.exercises.flatMap(signsOf));
        expect([...covered].sort()).toEqual([...lesson.signs].sort());
    });

    it.each(cases)("builds sound options for %i signs (seed %i)", (size, seed) => {
        const { lesson, signs } = makeLesson(size);
        const plan = planLesson(lesson, signs, seededRandom(seed));
        const choices = [...plan.exercises, ...Object.values(plan.repeats)];

        for (const exercise of choices) {
            if (exercise.kind === "which-sign" || exercise.kind === "which-clip") {
                expect(exercise.options).toHaveLength(OPTIONS);
                expect(new Set(exercise.options).size).toBe(OPTIONS); // no option twice
                expect(exercise.options.filter((o) => o === exercise.sign)).toHaveLength(1);
                for (const option of exercise.options) expect(lesson.signs).toContain(option);
            }
            if (exercise.kind === "match") {
                expect(new Set(exercise.signs).size).toBe(PAIRS);
                expect([...exercise.clips].sort()).toEqual([...exercise.signs].sort());
                expect([...exercise.words].sort()).toEqual([...exercise.signs].sort());
            }
        }
    });

    it.each([
        [
            4,
            2,
            [
                "which-sign",
                "which-clip",
                "which-sign",
                "match",
                "which-clip",
                "sign-it",
                "which-sign",
                "sign-it",
            ],
        ],
        [
            1,
            1,
            [
                "which-sign",
                "which-clip",
                "which-sign",
                "match",
                "which-clip",
                "sign-it",
                "which-sign",
                "which-clip",
            ],
        ],
        [
            0,
            0,
            [
                "which-sign",
                "which-clip",
                "which-sign",
                "match",
                "which-clip",
                "which-sign",
                "which-clip",
                "which-sign",
            ],
        ],
    ])(
        "with %i Practice signs it plans %i 'Sign it yourself' in this mix",
        (practiceSigns, expected, mix) => {
            const { lesson, signs } = makeLesson(5, (slug) => ({
                practice: Number(slug.split("-")[1]) < practiceSigns,
            }));
            const plan = planLesson(lesson, signs, seededRandom(7));

            expect(kinds(plan.exercises)).toEqual(mix);
            expect(kinds(plan.exercises).filter((k) => k === "sign-it")).toHaveLength(expected);
            expect(expected).toBeLessThanOrEqual(MAX_PRACTICE);
        },
    );

    it.each([
        ["practice is false", { practice: false }],
        ["it has no INCLUDE class", { includeClass: null }],
    ])("never asks to sign a sign when %s", (_name, change) => {
        for (const seed of SEEDS) {
            const { lesson, signs } = makeLesson(6, (slug) =>
                slug === "sign-0" || slug === "sign-3" ? change : {},
            );
            const plan = planLesson(lesson, signs, seededRandom(seed));
            const bySlug = new Map(signs.map((sign) => [sign.slug, sign]));

            for (const exercise of plan.exercises) {
                if (exercise.kind === "sign-it") {
                    expect(offeredInPractice(bySlug.get(exercise.sign)!)).toBe(true);
                }
            }
        }
    });

    it("puts 'Sign it yourself' next to other signs when it can", () => {
        for (const size of SIZES) {
            for (const seed of SEEDS) {
                const { lesson, signs } = makeLesson(size);
                const exercises = planLesson(lesson, signs, seededRandom(seed)).exercises;

                exercises.forEach((exercise, i) => {
                    if (exercise.kind !== "sign-it") return;
                    for (const near of [exercises[i - 1], exercises[i + 1]]) {
                        if (near) expect(signsOf(near)).not.toContain(exercise.sign);
                    }
                });
            }
        }
    });

    it("still plans 'Sign it yourself' when the only Practice sign is next to it", () => {
        // Only sign-0 can be practised. The plan still uses it, even if a neighbour has it too.
        for (const seed of SEEDS) {
            const { lesson, signs } = makeLesson(4, (slug) => ({ practice: slug === "sign-0" }));
            const exercises = planLesson(lesson, signs, seededRandom(seed)).exercises;

            expect(exercises.filter((e) => e.kind === "sign-it")).toEqual([
                { kind: "sign-it", sign: "sign-0" },
            ]);
        }
    });

    it("gives the same plan for the same seed, and another for another seed", () => {
        const { lesson, signs } = makeLesson(6);

        expect(planLesson(lesson, signs, seededRandom(42))).toEqual(
            planLesson(lesson, signs, seededRandom(42)),
        );
        expect(planLesson(lesson, signs, seededRandom(42))).not.toEqual(
            planLesson(lesson, signs, seededRandom(43)),
        );
    });

    it("has a repeat question for every sign", () => {
        const { lesson, signs } = makeLesson(4);
        const plan = planLesson(lesson, signs, seededRandom(1));

        expect(Object.keys(plan.repeats).sort()).toEqual([...lesson.signs].sort());
        for (const [sign, repeat] of Object.entries(plan.repeats)) {
            expect(repeat).toMatchObject({ kind: "which-sign", sign });
        }
    });

    it.each([
        ["3 signs", makeLesson(3).lesson, makeLesson(3).signs, "has 3 signs"],
        ["7 signs", makeLesson(7).lesson, makeLesson(7).signs, "has 7 signs"],
        [
            "a sign twice",
            { id: "twice", title: "T", signs: ["sign-0", "sign-1", "sign-2", "sign-0"] },
            makeLesson(4).signs,
            "the same sign twice",
        ],
        [
            "a missing sign",
            { id: "missing", title: "T", signs: ["sign-0", "sign-1", "sign-2", "nope"] },
            makeLesson(4).signs,
            '"nope", which is missing',
        ],
    ])("refuses a lesson with %s", (_name, lesson, signs, message) => {
        expect(() => planLesson(lesson, signs, seededRandom(1))).toThrow(message);
    });
});

describe("seededRandom and shuffle", () => {
    it("repeats for the same seed and stays in [0, 1)", () => {
        const a = seededRandom(5);
        const b = seededRandom(5);
        for (let i = 0; i < 1000; i++) {
            const value = a();
            expect(value).toBe(b());
            expect(value).toBeGreaterThanOrEqual(0);
            expect(value).toBeLessThan(1);
        }
    });

    it("shuffles a copy and keeps every item", () => {
        const items = [1, 2, 3, 4, 5, 6];
        const shuffled = shuffle(items, seededRandom(3));

        expect(items).toEqual([1, 2, 3, 4, 5, 6]);
        expect([...shuffled].sort()).toEqual(items);
    });
});

describe("the real course", () => {
    it.each(BUNDLED.lessons.map((lesson) => [lesson.id, lesson] as const))(
        "plans lesson %s",
        (_id, lesson) => {
            const plan = planLesson(lesson, BUNDLED.signs, seededRandom(1));

            expect(plan.exercises).toHaveLength(EXERCISES_PER_LESSON);
            expect(new Set(plan.exercises.flatMap(signsOf))).toEqual(new Set(lesson.signs));
        },
    );
});
