import { migrate } from "@/lib/progress/migrate";
import { describeIssues, type Result } from "@/lib/progress/result";
import { progressSchema, type ProgressState } from "@/lib/progress/state";

/** The marker in every saved copy. It tells a Sanket file from another JSON file. */
export const FILE_FORMAT = "sanket-progress";

/** A saved copy is small. A longer text is not a progress file, so we do not read it. */
export const MAX_FILE_CHARS = 1_000_000;

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The text of a "Save a copy" file. */
export function serialize(state: ProgressState): string {
    return JSON.stringify({ format: FILE_FORMAT, state }, null, 2);
}

/**
 * Reads the text of a "Load a copy" file. It checks the marker, brings old versions to the
 * current version and checks the shape. A bad file gives an error text for the learner.
 * It never merges. On success it returns the whole new state. The caller decides to replace
 * the old progress with it, and asks the learner first.
 */
export function parse(text: string): Result<ProgressState> {
    if (text.length > MAX_FILE_CHARS) {
        return { ok: false, error: "This file is too big to be a Sanket progress file." };
    }
    let json: unknown;
    try {
        json = JSON.parse(text);
    } catch {
        return {
            ok: false,
            error: "We could not read this file. It is not a Sanket progress file.",
        };
    }
    if (!isRecord(json) || json.format !== FILE_FORMAT || !("state" in json)) {
        return { ok: false, error: "This is not a Sanket progress file." };
    }
    const migrated = migrate(json.state);
    if (!migrated.ok) {
        return migrated;
    }
    const parsed = progressSchema.safeParse(migrated.value);
    if (!parsed.success) {
        return {
            ok: false,
            error: `This progress file is damaged. ${describeIssues(parsed.error)}`,
        };
    }
    return { ok: true, value: parsed.data };
}
