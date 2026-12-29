import { expect, it } from "vitest";
import { unitsWithClips } from "@/lib/fixtures/course";
import { learnSummary } from "@/lib/learn-summary";
import { createInitialState, type ProgressState } from "@/lib/progress/state";

const DAY = "2026-12-26";
const COURSE_UNITS = unitsWithClips();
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

const START = "/learn/greetings-1";
it.each<[string, ProgressState, number, string, string, string, string]>([
    ["a new learner", learner([]), 0, "Say hello", "Next lesson: 5 new feathers", START, "Start"],
    [
        "a learner who only saw a sign",
        learner([], [], ["hello"]),
        0,
        "Say hello",
        "Next lesson: 5 new feathers",
        START,
        "Start",
    ],
    [
        "3 of 5 signs",
        learner(slugs(first).slice(0, 3)),
        3,
        "Say hello",
        "2 feathers to go in this lesson",
        START,
        "Continue",
    ],
    [
        "all signs, but the lesson is not finished",
        learner(slugs(first)),
        5,
        "Say hello",
        "You know every sign in this lesson. Now finish it.",
        START,
        "Continue",
    ],
    [
        "the first lesson finished",
        learner(slugs(first), [first.id]),
        5,
        "Say good morning",
        "Next lesson: 4 new feathers",
        "/learn/greetings-2",
        "Start",
    ],
    [
        "the second lesson first",
        learner(slugs(second), [second.id]),
        4,
        "Say hello",
        "Next lesson: 5 new feathers",
        START,
        "Start",
    ],
    [
        "every lesson finished",
        learner(
            LESSONS.flatMap(slugs),
            LESSONS.map(({ id }) => id),
        ),
        40,
        "You finished every lesson",
        "Practise your signs to keep them.",
        "/practice",
        "Practise a sign",
    ],
])("%s", (_name, state, lit, heading, line, href, label) => {
    const summary = learnSummary(COURSE_UNITS, state);
    expect(summary).toMatchObject({ lit, total: 40, heading, line, action: { href, label } });
});

it("skips a lesson that is not ready, and offers Practice after the last ready one", () => {
    const some = unitsWithClips([LESSONS[0].id, LESSONS[2].id]);
    expect(learnSummary(some, learner([], [first.id])).next?.id).toBe(LESSONS[2].id);
    expect(learnSummary(some, learner([], [first.id, LESSONS[2].id]))).toMatchObject({
        next: null,
        heading: "You finished every lesson that is ready",
        action: { href: "/practice" },
    });
});

it("says it when no lesson is ready", () => {
    expect(learnSummary(unitsWithClips([]), learner([]))).toMatchObject({
        next: null,
        heading: "The lessons are not ready yet",
        action: { href: "/practice" },
    });
});

it("does not count a sign that is not in the course", () => {
    expect(learnSummary(COURSE_UNITS, learner(["hello", "old-sign"])).lit).toBe(1);
});
