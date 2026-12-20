import { migrate } from "@/lib/progress/migrate";
import { describeIssues } from "@/lib/progress/result";
import { createInitialState, progressSchema, type ProgressState } from "@/lib/progress/state";

/** The one key. All progress is one JSON text under this key. */
export const STORAGE_KEY = "sanket.progress";

/** The part of the browser `Storage` that we use. Tests pass a fake. */
export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type LoadResult = {
    state: ProgressState;
    /**
     * `empty`: nothing saved yet. `ok`: progress loaded.
     * `unreadable`: something is saved, but we cannot read it. `state` is then a new empty state,
     * `problem` says why, and `raw` is the saved text. The UI must tell the learner, and should
     * offer to keep `raw`, before the next save writes over it.
     */
    status: "empty" | "ok" | "unreadable";
    problem?: string;
    raw?: string;
};

export type ProgressStore = {
    /**
     * False when the browser blocks storage (for example a private window) or a write fails.
     * Progress is then only in memory and is lost when the page closes. The UI must say so.
     */
    readonly persistent: boolean;
    load(): LoadResult;
    save(state: ProgressState): void;
    /** Deletes the saved progress and returns a new empty state. */
    reset(): ProgressState;
};

function getBrowserStorage(): StorageLike | null {
    try {
        return typeof window === "undefined" ? null : window.localStorage;
    } catch {
        // Some browsers throw when the page only asks for `localStorage`.
        return null;
    }
}

function unreadable(raw: string, problem: string): LoadResult {
    return { state: createInitialState(), status: "unreadable", problem, raw };
}

export function createProgressStore(
    storage: StorageLike | null = getBrowserStorage(),
): ProgressStore {
    let persistent = storage !== null;
    let memory: string | null = null;

    function read(): string | null {
        if (storage !== null && persistent) {
            try {
                return storage.getItem(STORAGE_KEY);
            } catch {
                persistent = false;
            }
        }
        return memory;
    }

    function write(text: string): void {
        memory = text;
        if (storage !== null && persistent) {
            try {
                storage.setItem(STORAGE_KEY, text);
            } catch {
                persistent = false;
            }
        }
    }

    return {
        get persistent() {
            return persistent;
        },

        load(): LoadResult {
            const raw = read();
            if (raw === null) {
                return { state: createInitialState(), status: "empty" };
            }
            let json: unknown;
            try {
                json = JSON.parse(raw);
            } catch {
                return unreadable(raw, "The saved progress is not valid JSON.");
            }
            const migrated = migrate(json);
            if (!migrated.ok) {
                return unreadable(raw, migrated.error);
            }
            const parsed = progressSchema.safeParse(migrated.value);
            if (!parsed.success) {
                return unreadable(raw, describeIssues(parsed.error));
            }
            return { state: parsed.data, status: "ok" };
        },

        save(state: ProgressState): void {
            write(JSON.stringify(state));
        },

        reset(): ProgressState {
            memory = null;
            if (storage !== null) {
                try {
                    storage.removeItem(STORAGE_KEY);
                } catch {
                    persistent = false;
                }
            }
            return createInitialState();
        },
    };
}
