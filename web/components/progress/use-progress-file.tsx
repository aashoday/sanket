"use client";

import { useRef, useState } from "react";
import { MAX_FILE_CHARS, parse, serialize } from "@/lib/progress/file";
import type { ProgressState } from "@/lib/progress/state";
import { count, progressNumbers, type ProgressNumbers } from "@/lib/progress/summary";
import { useProgress } from "../progress-provider";
import { AlertDialog } from "../ui/alert-dialog";

function download(name: string, text: string) {
    const address = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = address;
    link.download = name;
    link.click();
    // Some browsers start the download a moment later.
    setTimeout(() => URL.revokeObjectURL(address), 10_000);
}

function Column({ title, numbers }: { title: string; numbers: ProgressNumbers | null }) {
    return (
        <div className="rounded-lg bg-muted p-4">
            <h3 className="text-lg leading-tight font-extrabold">{title}</h3>
            {numbers ? (
                <ul className="mt-2">
                    <li>{numbers.xp} XP</li>
                    <li>{count(numbers.streak, "day")} in a row</li>
                    <li>{count(numbers.signs, "sign")}</li>
                    <li>{count(numbers.badges, "badge")}</li>
                </ul>
            ) : (
                <p className="mt-2">Progress that we cannot read</p>
            )}
        </div>
    );
}

/**
 * "Save a copy" and "Load a copy". `parts` holds the hidden file input and the question before a
 * copy replaces the progress. Put it on the page once. `tell` shows a short message.
 */
export function useProgressFile(tell: (message: string) => void) {
    const { state, status, raw, today, replace } = useProgress();
    const input = useRef<HTMLInputElement>(null);
    const [copy, setCopy] = useState<ProgressState | null>(null);
    const [asking, setAsking] = useState(false);

    async function read(file: File) {
        tell("");
        // A character has at most 4 bytes. Read no more than `parse` needs to refuse a big file.
        const text = await file.slice(0, MAX_FILE_CHARS * 4 + 4).text();
        const result = parse(text);
        if (!result.ok) {
            tell(`${result.error} Nothing changed.`);
            return;
        }
        setCopy(result.value);
        setAsking(true);
    }

    return {
        save() {
            const name = `sanket-progress-${today}.json`;
            download(name, serialize(state));
            tell(`Saved ${name}. Look in your downloads.`);
        },
        /** Saves the text that Sanket cannot read, as it is. */
        saveRaw() {
            const name = `sanket-unreadable-progress-${today}.json`;
            download(name, raw ?? "");
            tell(`Saved ${name}. Look in your downloads.`);
        },
        load: () => input.current?.click(),
        parts: (
            <>
                <input
                    ref={input}
                    type="file"
                    accept=".json,application/json"
                    aria-label="Progress file"
                    hidden
                    onChange={(event) => {
                        const file = event.target.files?.[0];
                        // Empty it, so that the same file can be chosen again.
                        event.target.value = "";
                        if (file) {
                            read(file).catch(() =>
                                tell("We could not open this file. Nothing changed."),
                            );
                        }
                    }}
                />
                {copy && (
                    <AlertDialog
                        open={asking}
                        onOpenChange={setAsking}
                        danger={false}
                        title="Use this copy?"
                        description={
                            <>
                                <div className="grid grid-cols-2 gap-3">
                                    <Column
                                        title="In the copy"
                                        numbers={progressNumbers(copy, today)}
                                    />
                                    <Column
                                        title="On this device"
                                        numbers={
                                            status === "unreadable"
                                                ? null
                                                : progressNumbers(state, today)
                                        }
                                    />
                                </div>
                                <p>
                                    The copy replaces the progress on this device. You cannot get
                                    the old progress back.
                                </p>
                            </>
                        }
                        confirm="Yes, use the copy"
                        onConfirm={() => {
                            replace(copy);
                            tell("Your progress is loaded.");
                        }}
                    />
                )}
            </>
        ),
    };
}
