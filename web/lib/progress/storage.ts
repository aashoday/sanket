import { migrate } from "@/lib/progress/migrate";
import { describeIssues } from "@/lib/progress/result";
import { createInitialState, progressSchema, type ProgressState } from "@/lib/progress/state";

/**
 * The one key. All progress is one JSON text under this key.
 * Use one store for each page. Two stores (or two browser tabs) write the same key, and the
 * last write wins.
 */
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
     * `unavailable`: the browser refused to read the storage, so we do not know if progress is
     * saved. `state` is a new empty state that lives in memory only. The saved progress is not
     * changed, because the store does not write to a storage that failed.
     */
    status: "empty" | "ok" | "unreadable" | "unavailable";
    problem?: string;
    raw?: string;
};

export type ResetResult = {
    state: ProgressState;
    /** False if the browser refused to delete the saved progress. It may still be there. */
    deleted: boolean;
};

export type ProgressStore = {
    /**
     * False when the browser blocks storage (for example a private window) or an operation fails.
     * Progress is then only in memory and is lost when the page closes. The UI must say so.
     */
    readonly persistent: boolean;
    load(): LoadResult;
    save(state: ProgressState): void;
    /** Deletes the saved progress. Returns a new empty state and says if the delete worked. */
    reset(): ResetResult;
};

/** The browser refused access. Every call fails, so the store never says that a read or a delete worked. */
const REFUSED: StorageLike = {
    getItem: refuse,
    setItem: refuse,
    removeItem: refuse,
};

function refuse(): never {
    throw new Error("The browser refused access to the storage.");
}

function getBrowserStorage(): StorageLike | null {
    try {
        return typeof window === "undefined" ? null : window.localStorage;
    } catch {
        // Some browsers throw when the page only asks for `localStorage`.
        return REFUSED;
    }
}

function unreadable(raw: string, problem: string): LoadResult {
    return { state: createInitialState(), status: "unreadable", problem, raw };
}

export function createProgressStore(
    storage: StorageLike | null = getBrowserStorage(),
): ProgressStore {
    let persistent = storage !== null;
    // The last text that we read or wrote. It is the copy that we use when storage fails.
    let memory: string | null = null;
    // True when a read failed and we have no copy. Then we do not know what is saved.
    let readFailed = false;

    function read(): string | null {
        if (storage !== null && persistent) {
            try {
                memory = storage.getItem(STORAGE_KEY);
                return memory;
            } catch {
                persistent = false;
                readFailed = true;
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
                if (readFailed) {
                    return {
                        state: createInitialState(),
                        status: "unavailable",
                        problem: "The browser did not let us read the saved progress.",
                    };
                }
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

        reset(): ResetResult {
            memory = null;
            let deleted = true;
            if (storage !== null) {
                try {
                    storage.removeItem(STORAGE_KEY);
                } catch {
                    persistent = false;
                    deleted = false;
                }
            }
            // If the delete failed, saved progress may still exist. We do not know.
            readFailed = !deleted;
            return { state: createInitialState(), deleted };
        },
    };
}
