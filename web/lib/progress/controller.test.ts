import { expect, it, vi } from "vitest";
import { NOT_LOADED, ProgressController } from "./controller";
import { createInitialState } from "./state";
import { createProgressStore, STORAGE_KEY, type StorageLike } from "./storage";

const DAY = "2026-12-26";
const LESSON = { type: "lesson_complete" } as const;

/** A fake storage. Two controllers with the same one are two tabs. */
function fake(text?: string) {
    const saved = new Map<string, string>(text === undefined ? [] : [[STORAGE_KEY, text]]);
    const storage: StorageLike = {
        getItem: (key) => saved.get(key) ?? null,
        setItem: (key, value) => void saved.set(key, value),
        removeItem: (key) => void saved.delete(key),
    };
    return { storage, read: () => saved.get(STORAGE_KEY) };
}

function make(storage: StorageLike, now = () => new Date(2026, 11, 26, 12)) {
    return new ProgressController(createProgressStore(storage), now);
}

it("shows nothing until it loads", () => {
    const progress = make(fake().storage);
    expect(progress.getSnapshot()).toBe(NOT_LOADED);
    progress.load();
    expect(progress.getSnapshot()).toMatchObject({ ready: true, status: "empty", today: DAY });
});

it("saves XP at once, on the local day, and tells the screens", () => {
    const { storage, read } = fake();
    const progress = make(storage);
    const screen = vi.fn();
    progress.subscribe(screen);
    expect(progress.award(LESSON)).toBe(4);
    expect(progress.getSnapshot().state.xpByDay).toEqual({ [DAY]: 4 });
    expect(JSON.parse(read()!).xp).toBe(4);
    expect(screen).toHaveBeenCalled();
});

it("adds a badge at the change that earns it, and keeps its day", () => {
    let now = new Date(2026, 11, 26, 12);
    const progress = make(fake().storage, () => new Date(now));
    progress.update((state) => ({ ...state, lessons: { "greetings-1": DAY } }));
    now = new Date(2026, 11, 27, 12);
    progress.update((state) => ({ ...state, lessons: { ...state.lessons, "family-1": DAY } }));
    expect(progress.getSnapshot().state.badges).toEqual({ "first-lesson": DAY });
});

it("keeps the XP that another tab saved", () => {
    const { storage, read } = fake();
    const [one, two] = [make(storage), make(storage)];
    one.load();
    two.load();
    one.award(LESSON);
    two.award(LESSON);
    expect(JSON.parse(read()!).xp).toBe(8);
});

it("does not save over progress that it cannot read, but keeps the changes in memory", () => {
    const { storage, read } = fake("{broken");
    const progress = make(storage);
    progress.load();
    expect(progress.getSnapshot()).toMatchObject({ status: "unreadable", raw: "{broken" });
    expect(progress.getSnapshot().problem).toBeTruthy();
    progress.award(LESSON);
    progress.award(LESSON);
    progress.load();
    expect(progress.getSnapshot()).toMatchObject({ status: "unreadable", raw: "{broken" });
    expect(progress.getSnapshot().state.xp).toBe(8);
    expect(read()).toBe("{broken");
});

it("saves again after the learner replaces or deletes unreadable progress", () => {
    for (const decide of ["replace", "reset"] as const) {
        const { storage, read } = fake("{broken");
        const progress = make(storage);
        progress.load();
        if (decide === "replace") progress.replace(createInitialState());
        else expect(progress.reset()).toBe(true);
        expect(progress.getSnapshot().raw).toBeUndefined();
        progress.award(LESSON);
        expect(progress.getSnapshot().status).toBe("ok");
        expect(JSON.parse(read()!).xp).toBe(4);
    }
});

it("says that the progress is only in memory when the browser does not save", () => {
    const { storage } = fake();
    const progress = make({
        ...storage,
        setItem: () => {
            throw new Error("full");
        },
    });
    progress.award(LESSON);
    progress.award(LESSON);
    expect(progress.getSnapshot()).toMatchObject({ persistent: false, state: { xp: 8 } });
});

it("still says that the saved progress is unknown after a change", () => {
    const progress = make({
        ...fake().storage,
        getItem: () => {
            throw new Error("blocked");
        },
    });
    progress.load();
    progress.award(LESSON);
    progress.award(LESSON);
    expect(progress.getSnapshot()).toMatchObject({
        status: "unavailable",
        persistent: false,
        state: { xp: 8 },
    });
    expect(progress.getSnapshot().problem).toBeTruthy();
});

it("says when the browser did not delete the progress", () => {
    const { storage } = fake(JSON.stringify(createInitialState()));
    const progress = make({
        ...storage,
        removeItem: () => {
            throw new Error("blocked");
        },
    });
    progress.load();
    expect(progress.reset()).toBe(false);
    expect(progress.getSnapshot().status).toBe("unavailable");
});

it("gives XP to the new day after midnight", () => {
    let now = new Date(2026, 11, 26, 23, 59);
    const progress = make(fake().storage, () => new Date(now));
    progress.award(LESSON);
    now = new Date(2026, 11, 27, 0, 1);
    progress.award(LESSON);
    expect(progress.getSnapshot().state.xpByDay).toEqual({ [DAY]: 4, "2026-12-27": 4 });
    expect(progress.getSnapshot().today).toBe("2026-12-27");
});
