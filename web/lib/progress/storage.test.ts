import { afterEach, describe, expect, it, vi } from "vitest";

import { STORAGE_KEY, createProgressStore, type StorageLike } from "@/lib/progress/storage";
import { createInitialState, type ProgressState } from "@/lib/progress/state";

function makeState(): ProgressState {
    return { ...createInitialState(), xp: 5, xpByDay: { "2026-12-20": 5 } };
}

/** A fake storage with a Map inside. `overrides` replaces single functions. */
function fakeStorage(overrides: Partial<StorageLike> = {}) {
    const data = new Map<string, string>();
    const storage: StorageLike = {
        getItem: (key) => data.get(key) ?? null,
        setItem: (key, value) => {
            data.set(key, value);
        },
        removeItem: (key) => {
            data.delete(key);
        },
        ...overrides,
    };
    return { storage, data };
}

const blocked = () => {
    throw new Error("blocked");
};

afterEach(() => vi.unstubAllGlobals());

describe("createProgressStore", () => {
    it("starts empty and persistent", () => {
        const store = createProgressStore(fakeStorage().storage);
        expect(store.load()).toEqual({ state: createInitialState(), status: "empty" });
        expect(store.persistent).toBe(true);
    });

    it("saves under one key and loads the same state", () => {
        const { storage, data } = fakeStorage();
        const state = makeState();
        createProgressStore(storage).save(state);
        expect([...data.keys()]).toEqual([STORAGE_KEY]);
        expect(createProgressStore(storage).load()).toEqual({ state, status: "ok" });
    });

    it("reports saved text that is not JSON and does not change it", () => {
        const { storage, data } = fakeStorage();
        data.set(STORAGE_KEY, "{oops");
        const result = createProgressStore(storage).load();
        expect(result.status).toBe("unreadable");
        expect(result.raw).toBe("{oops");
        expect(result.problem).toContain("not valid JSON");
        expect(result.state).toEqual(createInitialState());
        expect(data.get(STORAGE_KEY)).toBe("{oops");
    });

    it("reports a saved state with a wrong shape", () => {
        const { storage, data } = fakeStorage();
        data.set(STORAGE_KEY, JSON.stringify({ ...makeState(), xp: 9 }));
        const result = createProgressStore(storage).load();
        expect(result.status).toBe("unreadable");
        expect(result.problem).toContain("xp");
    });

    it("reports data from a newer version", () => {
        const { storage, data } = fakeStorage();
        data.set(STORAGE_KEY, JSON.stringify({ ...makeState(), version: 2 }));
        const result = createProgressStore(storage).load();
        expect(result.status).toBe("unreadable");
        expect(result.problem).toContain("newer version");
    });

    it("says unavailable, not empty, when the first read is blocked", () => {
        const { storage, data } = fakeStorage({ getItem: blocked });
        data.set(STORAGE_KEY, JSON.stringify(makeState()));
        const store = createProgressStore(storage);
        expect(store.load().status).toBe("unavailable");
        expect(store.persistent).toBe(false);
        expect(data.get(STORAGE_KEY)).toBe(JSON.stringify(makeState()));
    });

    it("uses memory after a blocked read, and does not write to the storage", () => {
        const { storage, data } = fakeStorage({ getItem: blocked });
        const store = createProgressStore(storage);
        expect(store.load().status).toBe("unavailable");
        store.save(makeState());
        expect(store.load()).toEqual({ state: makeState(), status: "ok" });
        expect(data.size).toBe(0);
    });

    it("keeps a successful read when the next read fails", () => {
        const { storage, data } = fakeStorage();
        data.set(STORAGE_KEY, JSON.stringify(makeState()));
        let reads = 0;
        const flaky: StorageLike = {
            ...storage,
            getItem: (key) => {
                reads += 1;
                if (reads > 1) {
                    throw new Error("blocked");
                }
                return storage.getItem(key);
            },
        };
        const store = createProgressStore(flaky);
        expect(store.load()).toEqual({ state: makeState(), status: "ok" });
        expect(store.load()).toEqual({ state: makeState(), status: "ok" });
        expect(store.persistent).toBe(false);
    });

    it("sees that saved progress was deleted from outside", () => {
        const { storage, data } = fakeStorage();
        const store = createProgressStore(storage);
        store.save(makeState());
        expect(store.load().status).toBe("ok");
        data.delete(STORAGE_KEY);
        expect(store.load().status).toBe("empty");
    });

    it("uses memory when writing is blocked", () => {
        const { storage, data } = fakeStorage({ setItem: blocked });
        const store = createProgressStore(storage);
        expect(store.persistent).toBe(true);
        store.save(makeState());
        expect(store.persistent).toBe(false);
        expect(data.size).toBe(0);
        expect(store.load()).toEqual({ state: makeState(), status: "ok" });
    });

    it("uses memory when there is no storage", () => {
        const store = createProgressStore(null);
        expect(store.persistent).toBe(false);
        expect(store.load().status).toBe("empty");
        store.save(makeState());
        expect(store.load()).toEqual({ state: makeState(), status: "ok" });
    });

    it("reset deletes the saved progress and returns a new state", () => {
        const { storage, data } = fakeStorage();
        const store = createProgressStore(storage);
        store.save(makeState());
        expect(store.reset()).toEqual({ state: createInitialState(), deleted: true });
        expect(data.size).toBe(0);
        expect(store.load().status).toBe("empty");
    });

    it("reset also deletes the copy in memory", () => {
        const store = createProgressStore(null);
        store.save(makeState());
        expect(store.reset()).toEqual({ state: createInitialState(), deleted: true });
        expect(store.load().status).toBe("empty");
    });

    it("does not say empty or deleted when the browser refuses all access", () => {
        vi.stubGlobal("window", {
            get localStorage() {
                return blocked();
            },
        });
        const store = createProgressStore();
        expect(store.load().status).toBe("unavailable");
        expect(store.persistent).toBe(false);
        store.save(makeState());
        expect(store.load()).toEqual({ state: makeState(), status: "ok" });
        expect(store.reset().deleted).toBe(false);
        expect(store.load().status).toBe("unavailable");
    });

    it("reset says deleted is false when the browser refuses, and keeps the saved text", () => {
        const { storage, data } = fakeStorage({ removeItem: blocked });
        data.set(STORAGE_KEY, JSON.stringify(makeState()));
        const store = createProgressStore(storage);
        expect(store.reset()).toEqual({ state: createInitialState(), deleted: false });
        expect(store.persistent).toBe(false);
        expect(data.get(STORAGE_KEY)).toBe(JSON.stringify(makeState()));
    });
});
