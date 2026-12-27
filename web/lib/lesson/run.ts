import { signsOf, type Exercise, type LessonPlan } from "@/lib/lesson/plan";

/** A missed sign comes back after this many other exercises, or at the end if fewer are left. */
export const COME_BACK_AFTER = 2;
/** A sign comes back at most this many times in one lesson, so a lesson always ends. */
export const MAX_COME_BACKS = 2;

/**
 * What the camera check said ("Sign it yourself"). "looks_like" is right, "does_not_look_like"
 * is wrong, and "not_sure" is neither.
 */
export type SignItOutcome = "looks_like" | "does_not_look_like" | "not_sure";

export type Answer =
    /** "Which sign is this?" and "Which clip shows the word?": the slug that was chosen. */
    | { kind: "choice"; choice: string }
    /** "Match the pairs": each pair as [the sign of the clip, the sign of the word]. */
    | { kind: "match"; pairs: [clip: string, word: string][] }
    | { kind: "sign-it"; outcome: SignItOutcome };

export type LessonEvent =
    | { type: "answer"; answer: Answer }
    | { type: "continue" }
    /** "Skip: I have no camera now". Only for "Sign it yourself". */
    | { type: "skip" };

/**
 * How a planned exercise went the first time. A skip is not a wrong answer. `unsure` is "I'm
 * not sure" in "Sign it yourself": the checker could not tell, which is not the learner's
 * error. It is not wrong and not right.
 */
export type Outcome = "right" | "wrong" | "unsure" | "skipped";

/** What the feedback screen shows: "Correct!", "Not this time", or the grey "I'm not sure". */
export type FeedbackResult = "right" | "wrong" | "unsure";

export type Phase =
    | { name: "asking" }
    /**
     * `result` tells the screen which feedback to show. `missed` is empty unless the result is
     * `wrong`; then the screen shows the right answer and `answer`. `firstRight` has the signs that
     * are right for the first time in this lesson.
     */
    | {
          name: "feedback";
          result: FeedbackResult;
          missed: string[];
          firstRight: string[];
          answer: Answer;
      }
    | { name: "done" };

/** One exercise in the queue. `planned` is its place in the plan, or null for a sign that came back. */
export type QueueItem = { exercise: Exercise; planned: number | null };

export type LessonState = {
    plan: LessonPlan;
    queue: QueueItem[];
    /** The exercise being asked, or just answered. */
    position: number;
    phase: Phase;
    /** How each of the 8 planned exercises went. Null until it is answered or skipped. */
    outcomes: (Outcome | null)[];
    /** The signs the learner missed at least once, in the order they were missed. */
    missed: string[];
    /** The signs the learner got right at least once, also when the sign came back. */
    right: string[];
    comeBacks: Record<string, number>;
};

export function startLesson(plan: LessonPlan): LessonState {
    return {
        plan,
        queue: plan.exercises.map((exercise, planned) => ({ exercise, planned })),
        position: 0,
        phase: plan.exercises.length > 0 ? { name: "asking" } : { name: "done" },
        outcomes: plan.exercises.map(() => null),
        missed: [],
        right: [],
        comeBacks: {},
    };
}

/** The exercise to show, or null when the lesson is done. */
export function currentExercise(state: LessonState): Exercise | null {
    return state.phase.name === "done" ? null : state.queue[state.position].exercise;
}

/** The signs of `exercise` that `answer` got wrong. Null if the answer does not fit the exercise. */
function missedBy(exercise: Exercise, answer: Answer): string[] | null {
    switch (exercise.kind) {
        case "which-sign":
        case "which-clip":
            if (answer.kind !== "choice") return null;
            return answer.choice === exercise.sign ? [] : [exercise.sign];
        case "match": {
            if (answer.kind !== "match") return null;
            const right = new Set(
                answer.pairs.filter(([clip, word]) => clip === word).map(([clip]) => clip),
            );
            return exercise.signs.filter((sign) => !right.has(sign));
        }
        case "sign-it":
            if (answer.kind !== "sign-it") return null;
            return answer.outcome === "looks_like" ? [] : [exercise.sign];
    }
}

function next(state: LessonState): LessonState {
    const position = state.position + 1;
    return position < state.queue.length
        ? { ...state, position, phase: { name: "asking" } }
        : { ...state, phase: { name: "done" } };
}

/**
 * Runs one step of the lesson. It is pure: it returns a new state and never changes `state`.
 * An event that does not fit the state (for example "continue" while asking) changes nothing and
 * returns the same state.
 *
 * A missed sign comes back as an extra question (docs/web/lesson-engine.md): after
 * `COME_BACK_AFTER` other exercises, or at the end. It is a "Sign it yourself" again if it
 * was one, else the plan's "Which sign is this?" for that sign. Extra questions never count
 * as "first time right".
 */
export function stepLesson(state: LessonState, event: LessonEvent): LessonState {
    const item = state.phase.name === "done" ? null : state.queue[state.position];
    if (item === null) return state;

    if (event.type === "continue") {
        return state.phase.name === "feedback" ? next(state) : state;
    }
    if (state.phase.name !== "asking") return state;

    // The screens offer a skip for "Sign it yourself", and for the other types when a clip did not
    // load: the learner cannot answer, and a guess must not count.
    if (event.type === "skip") {
        const outcomes = [...state.outcomes];
        if (item.planned !== null) outcomes[item.planned] = "skipped";
        return next({ ...state, outcomes });
    }

    const answer = event.answer;
    const unsure = answer.kind === "sign-it" && answer.outcome === "not_sure";
    const found = missedBy(item.exercise, answer);
    if (found === null) return state;
    // "I'm not sure" misses nothing: the sign is not missed and does not come back.
    const missed = unsure ? [] : found;
    const result: FeedbackResult = unsure ? "unsure" : missed.length === 0 ? "right" : "wrong";

    // In a match, the signs of the right pairs are right, also when another pair is wrong.
    const right = unsure ? [] : signsOf(item.exercise).filter((sign) => !missed.includes(sign));

    const firstRight = right.filter((sign) => !state.right.includes(sign));

    const outcomes = [...state.outcomes];
    if (item.planned !== null) outcomes[item.planned] = result;

    const queue = [...state.queue];
    const comeBacks = { ...state.comeBacks };
    let at = Math.min(state.position + 1 + COME_BACK_AFTER, queue.length);
    for (const sign of missed) {
        const times = comeBacks[sign] ?? 0;
        if (times >= MAX_COME_BACKS) continue;
        comeBacks[sign] = times + 1;
        const exercise: Exercise =
            item.exercise.kind === "sign-it" ? { kind: "sign-it", sign } : state.plan.repeats[sign];
        queue.splice(at, 0, { exercise, planned: null });
        at += 1;
    }

    return {
        ...state,
        queue,
        comeBacks,
        outcomes,
        missed: [...state.missed, ...missed.filter((sign) => !state.missed.includes(sign))],
        right: [...state.right, ...firstRight],
        phase: { name: "feedback", result, missed, firstRight, answer },
    };
}

export type ExerciseResult = { kind: Exercise["kind"]; signs: string[]; outcome: Outcome };

export type LessonResult = {
    lessonId: string;
    /** The 8 planned exercises, in order. Extra questions are not here. */
    exercises: ExerciseResult[];
    /** How many of the 8 were right at the first try. L4 gives XP for these. */
    firstTimeRight: number;
    /** How many "Sign it yourself" got "I'm not sure". They give no exercise XP. */
    unsure: number;
    skipped: number;
    /** The signs missed at least once, in the order of the lesson. */
    missed: string[];
    /** The signs right at least once, also when they came back, in the order of the lesson. */
    right: string[];
};

/** The result of a finished lesson, or null while it is still running. */
export function lessonResult(state: LessonState): LessonResult | null {
    if (state.phase.name !== "done") return null;
    const exercises = state.plan.exercises.map((exercise, i) => ({
        kind: exercise.kind,
        signs: signsOf(exercise),
        // Every planned exercise is answered or skipped before the lesson is done.
        outcome: state.outcomes[i] ?? "skipped",
    }));
    return {
        lessonId: state.plan.lessonId,
        exercises,
        firstTimeRight: exercises.filter((exercise) => exercise.outcome === "right").length,
        unsure: exercises.filter((exercise) => exercise.outcome === "unsure").length,
        skipped: exercises.filter((exercise) => exercise.outcome === "skipped").length,
        missed: state.plan.signs.filter((sign) => state.missed.includes(sign)),
        right: state.plan.signs.filter((sign) => state.right.includes(sign)),
    };
}
