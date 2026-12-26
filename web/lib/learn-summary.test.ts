import { expect, it } from "vitest";
import { COURSE_UNITS } from "@/lib/course-outline";
import { learnSummary } from "@/lib/learn-summary";
import { createInitialState, type ProgressState } from "@/lib/progress/state";

const DAY = "2026-12-26";
const LESSONS = COURSE_UNITS.flatMap(({ lessons }) => lessons);
const [first, second] = LESSONS;

/** A learner who got `known` right, only saw `seen`, and finished `done`. */
const learner = (known: string[], done: string[] = [], seen: string[] = []): ProgressState => {
    const sign = (correct: number) => ({ firstSeen: DAY, lastSeen: DAY, correct, box: 1 });
    return {
        ...createInitialState(),
        signs: Object.fromEntries([
            ...known.map((slug) => [slug, sign(1)]),
            ...seen.map((slug) => [slug, sign(0)]),
        ]),
        lessons: Object.fromEntries(done.map((id) => [id, DAY])),
    };
};
const slugs = (lesson: typeof first) => lesson.signs.map(({ slug }) => slug);

it.each<[string, ProgressState, number, string, string, string]>([
    [
        "a new learner",
        learner([]),
        0,
        "Every feather is a sign. Learn one, and Mor lights it.",
        "/learn/greetings-1",
        "Start lesson 1",
    ],
    [
        "a learner who only saw a sign",
        learner([], [], ["hello"]),
        0,
        "Every feather is a sign. Learn one, and Mor lights it.",
        "/learn/greetings-1",
        "Start lesson 1",
    ],
    [
        "3 of 5 signs",
        learner(slugs(first).slice(0, 3)),
        3,
        "Learn a sign to light its feather. 2 signs to go in Greetings 1.",
        "/learn/greetings-1",
        "Continue Greetings 1",
    ],
    [
        "all signs, but the lesson is not finished",
        learner(slugs(first)),
        5,
        "You know every sign in Greetings 1. Now finish the lesson.",
        "/learn/greetings-1",
        "Continue Greetings 1",
    ],
    [
        "the first lesson finished",
        learner(slugs(first), [first.id]),
        5,
        "You finished 1 lesson. Next: Good morning, Good afternoon and more.",
        "/learn/greetings-2",
        "Start Greetings 2",
    ],
    [
        "the second lesson first",
        learner(slugs(second), [second.id]),
        4,
        "You finished 1 lesson. Next: Hello, How are you and more.",
        "/learn/greetings-1",
        "Start Greetings 1",
    ],
    [
        "every lesson finished",
        learner(
            LESSONS.flatMap(slugs),
            LESSONS.map(({ id }) => id),
        ),
        40,
        "You finished every lesson. Practise your signs to keep them.",
        "/practice",
        "Practise a sign",
    ],
])("%s", (_name, state, lit, line, href, label) => {
    const summary = learnSummary(COURSE_UNITS, state);
    expect(summary).toMatchObject({ lit, total: 40, line, action: { href, label } });
});

it("does not count a sign that is not in the course", () => {
    expect(learnSummary(COURSE_UNITS, learner(["hello", "old-sign"])).lit).toBe(1);
});
