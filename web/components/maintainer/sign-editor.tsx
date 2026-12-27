"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { contentChanged, type Changes } from "@/lib/maintainer/edit";
import type { Sign } from "@/lib/maintainer/signs";

type Props = {
    sign: Sign;
    busy: boolean;
    onSave: (changes: Changes) => void;
    onUpload: (file: File) => void;
    onDiscard?: () => void;
};

const FIELD = "rounded-lg border p-2";

export function SignEditor({ sign, busy, onSave, onUpload, onDiscard }: Props) {
    const [base] = useState(sign);
    const changed = contentChanged(base, sign);
    const [word, setWord] = useState(sign.word);
    const [steps, setSteps] = useState(sign.steps.join("\n"));
    const [note, setNote] = useState(sign.regional_note ?? "");
    const [include, setInclude] = useState(sign.include_class ?? "");
    const [practice, setPractice] = useState(sign.practice);
    const draft = sign.status === "draft";

    const save = () =>
        onSave({
            word: word.trim(),
            steps: steps
                .split("\n")
                .map((line) => line.trim())
                .filter(Boolean),
            regional_note: note.trim() || null,
            include_class: include.trim() || null,
            practice,
        });

    return (
        <section aria-label={`Edit ${sign.word}`} className="grid gap-3 rounded-2xl border p-4">
            <fieldset disabled={busy} className="grid gap-3">
                <label className="grid gap-1">
                    Word
                    <input
                        className={FIELD}
                        value={word}
                        onChange={(e) => setWord(e.target.value)}
                    />
                </label>
                <label className="grid gap-1">
                    Steps (one on each line)
                    <textarea
                        className={FIELD}
                        rows={4}
                        value={steps}
                        onChange={(e) => setSteps(e.target.value)}
                    />
                </label>
                <label className="grid gap-1">
                    Regional note
                    <input
                        className={FIELD}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                    />
                </label>
                <label className="grid gap-1">
                    INCLUDE class
                    <input
                        className={FIELD}
                        value={include}
                        onChange={(e) => setInclude(e.target.value)}
                    />
                </label>
                <label className="flex gap-2">
                    <input
                        type="checkbox"
                        checked={practice}
                        onChange={(e) => setPractice(e.target.checked)}
                    />
                    Practice
                </label>
                {!draft && (
                    <p>
                        A change of the word, steps, note or clip sends this sign back to draft. To
                        replace the clip, use &quot;Back to draft&quot; first.
                    </p>
                )}
                <div>
                    {changed && (
                        <p role="alert">
                            Someone else changed this sign. Copy what you need, then discard your
                            edits.{" "}
                            <Button variant="outline" onClick={onDiscard}>
                                Discard my edits
                            </Button>
                        </p>
                    )}
                    <Button disabled={busy || changed} onClick={save}>
                        Save
                    </Button>
                </div>
                {draft && (
                    <label className="grid gap-1">
                        Upload a clip (.glb, at most 5 MB)
                        <input
                            type="file"
                            accept=".glb"
                            disabled={busy}
                            onChange={(e) => {
                                const file = e.target.files?.[0];
                                e.target.value = "";
                                if (file) onUpload(file);
                            }}
                        />
                    </label>
                )}
            </fieldset>
        </section>
    );
}
