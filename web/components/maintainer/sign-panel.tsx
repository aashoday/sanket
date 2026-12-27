"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { actionsFor, statusSteps, type Action } from "@/lib/maintainer/review";
import type { Role } from "@/lib/maintainer/roles";
import type { Sign } from "@/lib/maintainer/signs";

const NAMES: Record<Action, string> = {
    request_review: "Ask for a review",
    approve_sign: "Approve as signer",
    return_to_draft: "Back to draft",
};

type Props = {
    sign: Sign;
    roles: Role[];
    busy: boolean;
    error: string | null;
    onAction: (action: Action, note: string) => void;
};

export function SignPanel({ sign, roles, busy, error, onAction }: Props) {
    const [note, setNote] = useState("");
    const actions = actionsFor(roles, sign.status);
    return (
        <section
            aria-label={`Details of ${sign.word}`}
            className="grid gap-3 rounded-2xl border p-4"
        >
            <h2 className="text-xl font-bold">{sign.word}</h2>
            <ol className="flex flex-wrap gap-4">
                {statusSteps(sign.status).map((step) => (
                    <li
                        key={step.label}
                        aria-current={step.state === "current" ? "step" : undefined}
                    >
                        {step.label}
                        {step.state === "done" && " ✓"}
                        {step.state === "current" && " (now)"}
                    </li>
                ))}
            </ol>
            <h3 className="font-bold">How to sign it</h3>
            {sign.steps.length > 0 ? (
                <ol className="list-decimal pl-5">
                    {sign.steps.map((text, i) => (
                        <li key={i}>{text}</li>
                    ))}
                </ol>
            ) : (
                <p>No steps yet.</p>
            )}
            {sign.regional_note && <p>Regional note: {sign.regional_note}</p>}
            {actions.includes("return_to_draft") && (
                <label className="grid gap-1">
                    Note for the signer
                    <textarea
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                        className="rounded-lg border p-2"
                    />
                </label>
            )}
            {error && <p role="alert">{error}</p>}
            <div className="flex flex-wrap gap-2">
                {actions.map((action) => (
                    <Button
                        key={action}
                        variant={action === "return_to_draft" ? "outline" : undefined}
                        disabled={busy}
                        onClick={() => onAction(action, note)}
                    >
                        {NAMES[action]}
                    </Button>
                ))}
            </div>
        </section>
    );
}
