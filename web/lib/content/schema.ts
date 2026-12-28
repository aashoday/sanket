import { z } from "@/lib/zod";

/**
 * Lowercase letters, digits and single hyphens, for example `thank-you`.
 * It is the rule for clip file names in docs/web/avatar-spec.md. We do not allow a hyphen at the
 * start or the end, or two hyphens together.
 */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const slugSchema = z
    .string()
    .regex(
        SLUG_PATTERN,
        "Use lowercase letters, digits and single hyphens, for example thank-you.",
    );

/**
 * Text that cannot be empty and cannot be only spaces. Postgres cannot store the character
 * U+0000 in a text, so it is refused here.
 */
const textSchema = z
    .string()
    .trim()
    .min(1, "Write some text. Spaces alone are not text.")
    .refine((value) => !value.includes("\0"), "Remove the character U+0000 from the text.");

export const REVIEW_STATUSES = ["draft", "in_review", "approved"] as const;

export const reviewStatusSchema = z.enum(REVIEW_STATUSES);

/** The avatar clip of one sign. The version goes up each time the clip changes. */
export const clipSchema = z.object({
    file: textSchema,
    version: z.number().int().positive(),
});

export const signSchema = z.object({
    slug: slugSchema,
    /** The English word that the learner sees. */
    word: textSchema,
    /** The INCLUDE class, for example "48. Hello". It is null if no class matches. */
    includeClass: textSchema.nullable(),
    /** False if Practice must not offer this sign (see docs/web/curriculum.md). */
    practice: z.boolean().default(true),
    /** "How to sign it": short numbered steps, written for the learner. */
    steps: z.array(textSchema),
    /** The avatar clip. It is null until the creator delivers it. */
    clip: clipSchema.nullable(),
    regionalNote: textSchema.nullable(),
    status: reviewStatusSchema,
    /** The signer who approved the sign. */
    reviewer: textSchema.nullable(),
    /** The date of the last change, as YYYY-MM-DD. */
    updated: z.iso.date(),
});

export const lessonSchema = z.object({
    id: slugSchema,
    title: textSchema,
    /** Sign slugs, in the order that the lesson shows them. */
    signs: z.array(slugSchema).min(1),
});

export const unitSchema = z.object({
    id: slugSchema,
    title: textSchema,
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
