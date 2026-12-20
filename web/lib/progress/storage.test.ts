import { describe, expect, it } from "vitest";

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

    it("uses memory when reading is blocked", () => {
        const store = createProgressStore(fakeStorage({ getItem: blocked }).storage);
        expect(store.load().status).toBe("empty");
        expect(store.persistent).toBe(false);
        store.save(makeState());
        expect(store.load()).toEqual({ state: makeState(), status: "ok" });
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
        store.save(makeState());
        expect(store.load()).toEqual({ state: makeState(), status: "ok" });
    });

    it("reset deletes the saved progress and returns a new state", () => {
        const { storage, data } = fakeStorage();
        const store = createProgressStore(storage);
        store.save(makeState());
        expect(store.reset()).toEqual(createInitialState());
        expect(data.size).toBe(0);
        expect(store.load().status).toBe("empty");
    });

    it("reset also deletes the copy in memory", () => {
        const store = createProgressStore(null);
        store.save(makeState());
        store.reset();
        expect(store.load().status).toBe("empty");
    });

    it("does not throw when removing is blocked", () => {
        const store = createProgressStore(fakeStorage({ removeItem: blocked }).storage);
        expect(() => store.reset()).not.toThrow();
        expect(store.persistent).toBe(false);
    });
});
