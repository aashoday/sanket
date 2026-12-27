import { describe, expect, it } from "vitest";

import { planLesson, type Exercise } from "./plan";
import { seededRandom } from "./random";
import { startLesson, stepLesson } from "./run";
import {
    allPaired,
    clipOfWord,
    exerciseHeading,
    lessonStep,
    matchAnswer,
    NO_PICKS,
    optionForKey,
    pickClip,
    pickWord,
    signToWatch,
} from "./screen";
import { makeLesson } from "./testing";

const word = (sign: string) => sign.toUpperCase();
const match: Extract<Exercise, { kind: "match" }> = {
    kind: "match",
    signs: ["a", "b", "c"],
    clips: ["b", "c", "a"],
    words: ["c", "a", "b"],
};

describe("optionForKey", () => {
    it.each([
        ["1", 4, 0],
        ["4", 4, 3],
        ["5", 4, null],
        ["0", 4, null],
        ["a", 4, null],
        ["ArrowDown", 4, null],
        ["3", 3, 2],
    ])("key %j with %i options gives %j", (key, count, index) => {
        expect(optionForKey(key, count)).toBe(index);
    });
});

describe("exerciseHeading", () => {
    it.each<[Exercise, string]>([
        [{ kind: "which-sign", sign: "a", options: [] }, "Which sign is this?"],
        [{ kind: "which-clip", sign: "a", options: [] }, "Which clip shows “A”?"],
        [match, "Match the signs to the words"],
        [{ kind: "sign-it", sign: "a" }, "Now you sign it"],
    ])("%j", (exercise, heading) => {
        expect(exerciseHeading(exercise, word)).toBe(heading);
    });

    it("never gives the answer of 'Which sign is this?'", () => {
        expect(
            exerciseHeading({ kind: "which-sign", sign: "hello", options: [] }, word),
        ).not.toContain("HELLO");
    });
});

describe("signToWatch", () => {
    it("is the sign of the exercise, or the first missed sign of a match", () => {
        expect(signToWatch({ kind: "which-clip", sign: "a", options: [] }, ["a"])).toBe("a");
        expect(signToWatch(match, ["c", "a"])).toBe("c");
        expect(signToWatch(match, [])).toBe("a");
    });
});

describe("lessonStep", () => {
    it("counts from 1, and grows when a sign comes back", () => {
        const { lesson, signs } = makeLesson(5);
        let state = startLesson(planLesson(lesson, signs, seededRandom(7)));
        expect(lessonStep(state)).toEqual({ number: 1, total: 8 });

        state = stepLesson(state, { type: "answer", answer: { kind: "choice", choice: "nope" } });
        expect(lessonStep(state)).toEqual({ number: 1, total: 9 });
        state = stepLesson(state, { type: "continue" });
        expect(lessonStep(state)).toEqual({ number: 2, total: 9 });
    });
});

describe("matching the pairs", () => {
    it("pairs a clip with the word tapped after it", () => {
        let picks = pickClip(NO_PICKS, "b");
        expect(picks).toEqual({ clip: "b", pairs: {} });
        picks = pickWord(picks, "b");
        expect(picks).toEqual({ clip: null, pairs: { b: "b" } });
        expect(clipOfWord(picks, "b")).toBe("b");
        expect(clipOfWord(picks, "a")).toBeNull();
    });

    it("does nothing for a word when no clip waits", () => {
        expect(pickWord(NO_PICKS, "a")).toBe(NO_PICKS);
    });

    it("lets the learner take back a clip, or tap it again to stop", () => {
        const paired = pickWord(pickClip(NO_PICKS, "b"), "a");
        expect(pickClip(paired, "b")).toEqual({ clip: "b", pairs: {} });
        expect(pickClip(pickClip(NO_PICKS, "b"), "b")).toEqual(NO_PICKS);
    });

    it("gives a word to one clip at a time", () => {
        let picks = pickWord(pickClip(NO_PICKS, "a"), "c");
        picks = pickWord(pickClip(picks, "b"), "c");
        expect(picks.pairs).toEqual({ b: "c" });
    });

    it("is done when every clip has a word, and gives the pairs to the engine", () => {
        let picks = NO_PICKS;
        for (const [clip, given] of [
            ["a", "a"],
            ["b", "c"],
        ])
            picks = pickWord(pickClip(picks, clip), given);
        expect(allPaired(picks, match)).toBe(false);
        picks = pickWord(pickClip(picks, "c"), "b");
        expect(allPaired(picks, match)).toBe(true);
        expect(matchAnswer(picks).sort()).toEqual([
            ["a", "a"],
            ["b", "c"],
            ["c", "b"],
        ]);
    });
});
