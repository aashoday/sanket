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

/** P0001 and P0002 are the messages of our own database functions, already in plain words. */
export function errorText(error: { code?: string; message?: string }): string {
    if (error.code === "42501") return "Your account is not allowed to do this.";
    if ((error.code === "P0001" || error.code === "P0002") && error.message) return error.message;
    if (error.code === "23514") return "A value is not allowed. Check the fields and try again.";
    return "Something went wrong. Check your connection and try again.";
}
