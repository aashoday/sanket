import { z } from "@/lib/zod";

/**
 * Lowercase letters, digits and single hyphens, for example `thank-you`.
 * It is the rule for clip file names in docs/web/avatar-spec.md. We do not allow a hyphen at the
 * start or the end, or two hyphens together.
 */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * The longest texts, in characters, and the most steps. The database has the same limits
 * (supabase/migrations/20270102180000_text_limits.sql), and a test compares them.
 */
export const TEXT_LIMITS = {
    slug: 60,
    title: 80,
    word: 60,
    includeClass: 60,
    step: 300,
    steps: 12,
    regionalNote: 500,
    reviewer: 60,
    reviewNote: 500,
} as const;

export const slugSchema = z
    .string()
    .max(TEXT_LIMITS.slug, `Use at most ${TEXT_LIMITS.slug} characters.`)
    .regex(
        SLUG_PATTERN,
        "Use lowercase letters, digits and single hyphens, for example thank-you.",
    );

/** Control characters, line breaks, and characters that change the text direction. */
const REFUSED_CHARACTER =
    /[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/;

function refusedCharacter(value: string): string | null {
    const found = REFUSED_CHARACTER.exec(value);
    if (!found) return null;
    return `U+${found[0].charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}`;
}

/** Text that cannot be empty, only spaces or too long, with no hidden control characters. */
const textSchema = (max: number) =>
    z
        .string()
        .trim()
        .min(1, "Write some text. Spaces alone are not text.")
        // Counts characters as Postgres does: an emoji is one, not two.
        .refine((value) => [...value].length <= max, `Use at most ${max} characters.`)
        .refine((value) => refusedCharacter(value) === null, {
            error: (issue) =>
                `Remove the character ${refusedCharacter(issue.input as string)} from the text.`,
        });

export const REVIEW_STATUSES = ["draft", "in_review", "approved"] as const;

export const reviewStatusSchema = z.enum(REVIEW_STATUSES);

/** The avatar clip of one sign. The version goes up each time the clip changes. */
export const clipSchema = z.object({
    file: textSchema(TEXT_LIMITS.slug + ".glb".length),
    version: z.number().int().positive(),
});

export const signSchema = z.object({
    slug: slugSchema,
    /** The English word that the learner sees. */
    word: textSchema(TEXT_LIMITS.word),
    /** The INCLUDE class, for example "48. Hello". It is null if no class matches. */
    includeClass: textSchema(TEXT_LIMITS.includeClass).nullable(),
    /** False if Practice must not offer this sign (see docs/web/curriculum.md). */
    practice: z.boolean().default(true),
    /** "How to sign it": short numbered steps, written for the learner. */
    steps: z
        .array(textSchema(TEXT_LIMITS.step))
        .max(TEXT_LIMITS.steps, `Use at most ${TEXT_LIMITS.steps} steps.`),
    /** The avatar clip. It is null until the creator delivers it. */
    clip: clipSchema.nullable(),
    regionalNote: textSchema(TEXT_LIMITS.regionalNote).nullable(),
    status: reviewStatusSchema,
    /** The signer who approved the sign. */
    reviewer: textSchema(TEXT_LIMITS.reviewer).nullable(),
    /** The date of the last change, as YYYY-MM-DD. */
    updated: z.iso.date(),
});

export const lessonSchema = z.object({
    id: slugSchema,
    title: textSchema(TEXT_LIMITS.title),
    /** Sign slugs, in the order that the lesson shows them. */
    signs: z.array(slugSchema).min(1),
});

export const unitSchema = z.object({
    id: slugSchema,
    title: textSchema(TEXT_LIMITS.title),
    /** Lesson ids, in the order that the course map shows them. */
    lessons: z.array(slugSchema).min(1),
});

/** All course content. Learn, Practice and the maintainer area read this one shape. */
export const contentSchema = z.object({
    units: z.array(unitSchema),
    lessons: z.array(lessonSchema),
    signs: z.array(signSchema),
});

export type ReviewStatus = z.infer<typeof reviewStatusSchema>;
export type Clip = z.infer<typeof clipSchema>;
export type Sign = z.infer<typeof signSchema>;
export type Lesson = z.infer<typeof lessonSchema>;
export type Unit = z.infer<typeof unitSchema>;
export type Content = z.infer<typeof contentSchema>;
