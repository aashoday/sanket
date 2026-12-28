import { slugSchema } from "@/lib/content/schema";
import { z } from "@/lib/zod";

export const PROGRESS_VERSION = 1;

export const DEFAULT_DAILY_GOAL = 30;

/** The 3 results of Practice (see docs/web/design.md). */
export const PRACTICE_OUTCOMES = ["looks_like", "does_not_look_like", "not_sure"] as const;

/** A local calendar day as YYYY-MM-DD. */
const daySchema = z.iso.date();

const countSchema = z.number().int().nonnegative();

const dailyGoalSchema = z.union([z.literal(10), z.literal(20), z.literal(30), z.literal(50)]);

/** What the learner did with one sign. The key is the sign slug. */
export const signProgressSchema = z.object({
    firstSeen: daySchema,
    lastSeen: daySchema,
    /** How many times the learner got an exercise with this sign right. */
    correct: countSchema,
    /** Review box from 1 (look again soon) to 5 (known well). */
    box: z.number().int().min(1).max(5),
});

export const practiceResultSchema = z.object({
    outcome: z.enum(PRACTICE_OUTCOMES),
    day: daySchema,
});

/**
 * All progress of one learner. It is plain data. It stays on the device.
 * The streak is not stored. It is computed from the days in `xpByDay`.
 */
export const progressSchema = z
    .object({
        version: z.literal(PROGRESS_VERSION),
        /** All XP. It must be the sum of `xpByDay`. */
        xp: countSchema,
        /** XP for each local day. */
        xpByDay: z.record(daySchema, countSchema),
        signs: z.record(slugSchema, signProgressSchema),
        /** Lesson id and the first day that the learner finished the lesson. */
        lessons: z.record(slugSchema, daySchema),
        /** The last Practice result for each sign. */
        practice: z.record(slugSchema, practiceResultSchema),
        /**
         * How many times the learner practised each sign on `day`. It holds only the day of the
         * last practice. On a new day, the counts start again from zero (see awardXp).
         * Practising a sign gives XP at most 3 times a day.
         */
        practiceToday: z
            .object({ day: daySchema, counts: z.record(slugSchema, countSchema) })
            .nullable(),
        /** Badge id and the day the badge was earned. */
        badges: z.record(slugSchema, daySchema),
        counters: z.object({
            /** How many times the learner watched each sign at half speed. */
            halfSpeedWatches: z.record(slugSchema, countSchema),
            /** The views that the learner saw for each sign (view ids, for example "front"). */
            viewsSeen: z.record(slugSchema, z.array(slugSchema)),
        }),
        settings: z.object({ dailyGoal: dailyGoalSchema }),
    })
    .refine((state) => state.xp === Object.values(state.xpByDay).reduce((a, b) => a + b, 0), {
        message: "xp must be the sum of xpByDay.",
        path: ["xp"],
    })
    .refine(
        (state) => Object.values(state.signs).every((sign) => sign.firstSeen <= sign.lastSeen),
        { message: "A sign has firstSeen after lastSeen.", path: ["signs"] },
    );

export type ProgressState = z.infer<typeof progressSchema>;
export type SignProgress = z.infer<typeof signProgressSchema>;
export type PracticeOutcome = (typeof PRACTICE_OUTCOMES)[number];
export type DailyGoal = ProgressState["settings"]["dailyGoal"];

/** The state of a new learner. */
export function createInitialState(): ProgressState {
    return {
        version: PROGRESS_VERSION,
        xp: 0,
        xpByDay: {},
        signs: {},
        lessons: {},
        practice: {},
        practiceToday: null,
        badges: {},
        counters: { halfSpeedWatches: {}, viewsSeen: {} },
        settings: { dailyGoal: DEFAULT_DAILY_GOAL },
    };
}
