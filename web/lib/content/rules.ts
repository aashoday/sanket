import classes from "@/lib/classes.json";
import { contentSchema, type Clip, type Sign } from "@/lib/content/schema";

/** One error. `path` says where it is, for example `lessons[0].signs[2]`. */
export type ContentError = { path: string; message: string };

type Add = (path: string, message: string) => void;

const INCLUDE_CLASSES: ReadonlySet<string> = new Set(classes);

export const REVIEWED_LABEL = "Reviewed by a signer";
export const NOT_REVIEWED_LABEL = "Not yet reviewed by a fluent signer";

/** Turns a zod path such as ["lessons", 0, "signs"] into `lessons[0].signs`. */
function formatPath(path: readonly PropertyKey[]): string {
    let text = "";
    for (const part of path) {
        if (typeof part === "number") {
            text += `[${part}]`;
        } else {
            text += text === "" ? String(part) : `.${String(part)}`;
        }
    }
    return text === "" ? "(root)" : text;
}

/** Reports each repeated id. Returns the set of ids. */
function collectIds(ids: string[], collection: string, key: string, add: Add): Set<string> {
    const firstIndex = new Map<string, number>();
    ids.forEach((id, index) => {
        const first = firstIndex.get(id);
        if (first === undefined) {
            firstIndex.set(id, index);
        } else {
            add(
                `${collection}[${index}].${key}`,
                `"${id}" is already used by ${collection}[${first}].`,
            );
        }
    });
    return new Set(firstIndex.keys());
}

/**
 * Checks all content. It returns every error with its path. It never throws.
 * If the shape is wrong, it returns only the shape errors. The other rules need a valid shape.
 */
export function validateContent(input: unknown): ContentError[] {
    const parsed = contentSchema.safeParse(input);
    if (!parsed.success) {
        return parsed.error.issues.map((issue) => ({
            path: formatPath(issue.path),
            message: issue.message,
        }));
    }

    const { units, lessons, signs } = parsed.data;
    const errors: ContentError[] = [];
    const add: Add = (path, message) => {
        errors.push({ path, message });
    };

    const signSlugs = collectIds(
        signs.map((sign) => sign.slug),
        "signs",
        "slug",
        add,
    );
    const lessonIds = collectIds(
        lessons.map((lesson) => lesson.id),
        "lessons",
        "id",
        add,
    );
    collectIds(
        units.map((unit) => unit.id),
        "units",
        "id",
        add,
    );

    units.forEach((unit, i) => {
        unit.lessons.forEach((id, k) => {
            if (!lessonIds.has(id)) {
                add(`units[${i}].lessons[${k}]`, `Lesson "${id}" does not exist.`);
            }
        });
    });

    lessons.forEach((lesson, i) => {
        const inThisLesson = new Set<string>();
        lesson.signs.forEach((slug, k) => {
            const path = `lessons[${i}].signs[${k}]`;
            if (!signSlugs.has(slug)) {
                add(path, `Sign "${slug}" does not exist.`);
            } else if (inThisLesson.has(slug)) {
                add(path, `Sign "${slug}" is in this lesson twice.`);
            }
            inThisLesson.add(slug);
        });
    });

    signs.forEach((sign, i) => {
        const at = (key: string) => `signs[${i}].${key}`;
        if (sign.includeClass !== null && !INCLUDE_CLASSES.has(sign.includeClass)) {
            add(at("includeClass"), `"${sign.includeClass}" is not an INCLUDE class.`);
        }
        if (sign.status !== "draft" && sign.clip === null) {
            add(at("clip"), `A sign with the status ${sign.status} needs an avatar clip.`);
        }
        if (sign.status === "approved") {
            if (sign.reviewer === null) {
                add(at("reviewer"), "An approved sign needs a reviewer.");
            }
            if (sign.steps.length === 0) {
                add(at("steps"), 'An approved sign needs the steps of "How to sign it".');
            }
        }
    });

    return errors;
}

/**
 * Sets a new clip. If the clip changes (another version or another file), the sign goes back to
 * `draft` and loses its reviewer, because a signer has not seen the new clip.
 * If the clip does not change, it returns the same sign.
 */
export function changeClip(sign: Sign, clip: Clip | null, updated: string): Sign {
    const changed = sign.clip?.version !== clip?.version || sign.clip?.file !== clip?.file;
    if (!changed) {
        return sign;
    }
    return { ...sign, clip, status: "draft", reviewer: null, updated };
}

/** The review chip of a sign. The text says "Reviewed by a signer" only for `approved`. */
export function reviewChip(sign: Sign): { reviewed: boolean; label: string } {
    const reviewed = sign.status === "approved";
    return { reviewed, label: reviewed ? REVIEWED_LABEL : NOT_REVIEWED_LABEL };
}

/** True if Practice may offer the sign: it must have an INCLUDE class and `practice` must be on. */
export function offeredInPractice(sign: Sign): boolean {
    return sign.practice && sign.includeClass !== null;
}
