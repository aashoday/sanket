import { expect, it } from "vitest";

import { actionsFor, errorText, statusSteps, tabCounts } from "@/lib/maintainer/review";

it("shows each role only its own buttons", () => {
    expect(actionsFor(["maintainer"], "draft")).toEqual(["request_review"]);
    expect(actionsFor(["maintainer"], "in_review")).toEqual(["return_to_draft"]);
    expect(actionsFor(["signer"], "draft")).toEqual([]);
    expect(actionsFor(["signer"], "in_review")).toEqual(["approve_sign", "return_to_draft"]);
    expect(actionsFor(["maintainer", "signer"], "approved")).toEqual(["return_to_draft"]);
    expect(actionsFor([], "in_review")).toEqual([]);
});

it("counts the signs of each tab", () => {
    const signs = [{ status: "draft" }, { status: "draft" }, { status: "approved" }] as const;
    expect(tabCounts([...signs])).toEqual({ all: 3, draft: 2, in_review: 0, approved: 1 });
});

it("marks the status steps", () => {
    const states = (status: "draft" | "in_review" | "approved") =>
        statusSteps(status).map((step) => step.state);
    expect(states("draft")).toEqual(["current", "todo", "todo"]);
    expect(states("in_review")).toEqual(["done", "current", "todo"]);
    expect(states("approved")).toEqual(["done", "done", "done"]);
});

it("puts database errors in plain words", () => {
    expect(errorText({ code: "42501", message: "permission denied" })).toBe(
        "Your account is not allowed to do this.",
    );
    expect(errorText({ code: "P0001", message: "The sign has no avatar clip." })).toBe(
        "The sign has no avatar clip.",
    );
    expect(errorText({ code: "23514" })).toMatch(/not allowed/);
    expect(errorText({})).toMatch(/went wrong/);
});
