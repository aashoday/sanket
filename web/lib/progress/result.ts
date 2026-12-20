import type { ZodError } from "zod";

/** The result of a function that can fail. It never throws. The error text is for the learner. */
export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

/** Turns the first zod issues into one short text, for example `xp: xp must be the sum…`. */
export function describeIssues(error: ZodError, limit = 3): string {
    const shown = error.issues
        .slice(0, limit)
        .map(
            (issue) =>
                `${issue.path.length > 0 ? issue.path.map(String).join(".") : "(root)"}: ${issue.message}`,
        );
    const more = error.issues.length - shown.length;
    return more > 0 ? `${shown.join(" ")} (and ${more} more)` : shown.join(" ");
}
