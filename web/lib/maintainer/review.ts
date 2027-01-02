import { TEXT_LIMITS } from "@/lib/content/schema";
import type { Role } from "@/lib/maintainer/roles";

export type Status = "draft" | "in_review" | "approved";
export type Action = "request_review" | "approve_sign" | "return_to_draft";
export type Tab = "all" | Status;

/** The buttons to show. The database is the real protection. */
export function actionsFor(roles: Role[], status: Status): Action[] {
    const maintainer = roles.includes("maintainer");
    const signer = roles.includes("signer");
    const actions: Action[] = [];
    if (maintainer && status === "draft") actions.push("request_review");
    if (signer && status === "in_review") actions.push("approve_sign");
    if ((maintainer || signer) && status !== "draft") actions.push("return_to_draft");
    return actions;
}

export function tabCounts(signs: { status: Status }[]): Record<Tab, number> {
    const counts = { all: signs.length, draft: 0, in_review: 0, approved: 0 };
    for (const sign of signs) counts[sign.status] += 1;
    return counts;
}

export type Step = { label: string; state: "done" | "current" | "todo" };

const STEPS: [Status, string][] = [
    ["draft", "Draft"],
    ["in_review", "In review"],
    ["approved", "Approved by signer"],
];

export function statusSteps(status: Status): Step[] {
    const at = STEPS.findIndex(([key]) => key === status);
    return STEPS.map(([, label], i) => ({
        label,
        state: i < at || status === "approved" ? "done" : i === at ? "current" : "todo",
    }));
}

/** The fields of the sign editor and the note, by the start of the name of a database rule. */
const FIELDS: Record<string, { name: string; max: number }> = {
    signs_word: { name: "word", max: TEXT_LIMITS.word },
    signs_include_class: { name: "INCLUDE class", max: TEXT_LIMITS.includeClass },
    signs_regional_note: { name: "regional note", max: TEXT_LIMITS.regionalNote },
    signs_steps: { name: "step", max: TEXT_LIMITS.step },
    sign_review_log_note: { name: "note", max: TEXT_LIMITS.reviewNote },
};

/** Plain words for the database rule that refused a value. Postgres names it in its message. */
function ruleText(message = ""): string {
    const rule = /check constraint "(\w+)"/.exec(message)?.[1] ?? "";
    if (rule === "signs_steps_count") return `Write at most ${TEXT_LIMITS.steps} steps.`;
    const [, start, kind] = /^(\w+)_(length|characters|not_blank)$/.exec(rule) ?? [];
    const field = FIELDS[start];
    if (!field) return "A value is not allowed. Check the fields and try again.";
    if (kind === "length")
        return `The ${field.name} is too long. Use at most ${field.max} characters.`;
    if (kind === "not_blank") return `The ${field.name} is empty. Write some text.`;
    return `The ${field.name} has a hidden character that is not allowed. Delete the text and type it again.`;
}

/** P0001 and P0002 are the messages of our own database functions, already in plain words. */
export function errorText(error: { code?: string; message?: string }): string {
    if (error.code === "42501") return "Your account is not allowed to do this.";
    if ((error.code === "P0001" || error.code === "P0002") && error.message) return error.message;
    if (error.code === "23514") return ruleText(error.message);
    return "Something went wrong. Check your connection and try again.";
}
