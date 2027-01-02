// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { BUNDLED_COURSE } from "@/lib/content/client";
import { toLessonSign } from "@/lib/lesson/signs";
import { localDay } from "@/lib/progress/day";
import { serialize } from "@/lib/progress/file";
import { createInitialState, type ProgressState } from "@/lib/progress/state";
import { STORAGE_KEY } from "@/lib/progress/storage";
import { ProgressProvider } from "../progress-provider";
import { ProgressDashboard } from "./dashboard";

const TODAY = localDay(new Date());
const SIGNS = BUNDLED_COURSE.signs.map(toLessonSign);
let saved: Map<string, string>;
let canSave: boolean;
let canDelete: boolean;

beforeEach(() => {
    saved = new Map();
    canSave = true;
    canDelete = true;
    vi.stubGlobal("localStorage", {
        getItem: (key: string) => saved.get(key) ?? null,
        setItem: (key: string, value: string) => {
            if (!canSave) throw new Error("full");
            saved.set(key, value);
        },
        removeItem: (key: string) => {
            if (!canDelete) throw new Error("blocked");
            saved.delete(key);
        },
    });
    vi.stubGlobal("scrollTo", vi.fn());
    // jsdom cannot make a download address.
    URL.createObjectURL = vi.fn(() => "blob:test");
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

const some = (changes: Partial<ProgressState> = {}): ProgressState => ({
    ...createInitialState(),
    xp: 12,
    xpByDay: { [TODAY]: 12 },
    badges: { "first-practice": "2026-12-25" },
    ...changes,
});

function open(state?: ProgressState | string) {
    if (state) saved.set(STORAGE_KEY, typeof state === "string" ? state : JSON.stringify(state));
    return render(<ProgressDashboard signs={SIGNS} model={null} />, { wrapper: ProgressProvider });
}

const button = (name: string) => screen.getByRole("button", { name });
const choose = (text: string) =>
    fireEvent.change(screen.getByLabelText("Progress file"), {
        target: { files: [new File([text], "copy.json")] },
    });

it("shows a new visitor one start, and no zeros", async () => {
    const { container } = open();
    expect(screen.getByRole("heading", { name: "Your progress starts here" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Start your first lesson" }).getAttribute("href")).toBe(
        "/learn/greetings-1",
    );
    expect(button("Load progress from a file")).toBeTruthy();
    expect(screen.getAllByRole("heading")).toHaveLength(1);
    expect(container.textContent).not.toMatch(/\d/);
    expect((await axe(container)).violations).toEqual([]);
});

it("shows a badge that the learner earned before the first XP", () => {
    open({ ...createInitialState(), badges: { "every-angle": TODAY } });
    expect(screen.queryByText("Your progress starts here")).toBeNull();
    expect(screen.getByText("1 of 10 earned. 0 XP in total.")).toBeTruthy();
    expect(button("Save a copy")).toBeTruthy();
    expect(button("Delete progress")).toBeTruthy();
});

it.each([
    ["watched signs", { counters: { halfSpeedWatches: {}, viewsSeen: { hello: ["front"] } } }],
    ["picked a daily goal", { settings: { dailyGoal: 10 as const } }],
])("lets a learner who only %s delete that", async (_, changes) => {
    open({ ...createInitialState(), ...changes });
    expect(screen.getByRole("heading", { name: "Your progress starts here" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Badges" })).toBeNull();
    expect(button("Save a copy")).toBeTruthy();
    fireEvent.click(button("Delete progress"));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog.textContent).toContain("everything that Sanket saved on this device");
    fireEvent.click(within(dialog).getByText("Yes, delete everything"));
    expect(saved.size).toBe(0);
    expect(screen.queryByRole("button", { name: "Delete progress" })).toBeNull();
});

it("shows the numbers after one lesson", () => {
    const sign = { firstSeen: TODAY, lastSeen: TODAY, correct: 1, box: 1 };
    open(some({ badges: {}, signs: { hello: sign }, lessons: { "greetings-1": TODAY } }));
    expect(screen.queryByText("Your progress starts here")).toBeNull();
    expect(screen.getByRole("heading", { name: "1 of 40 signs" })).toBeTruthy();
    expect(screen.getByText("0 of 10 earned. 12 XP in total.")).toBeTruthy();
});

it("shows the numbers after a new visitor loads a copy", async () => {
    open();
    choose(serialize(some()));
    const dialog = await screen.findByRole("alertdialog", { name: "Use this copy?" });
    fireEvent.click(within(dialog).getByText("Yes, use the copy"));
    expect(screen.queryByText("Your progress starts here")).toBeNull();
    expect(screen.getByRole("heading", { name: "1 day in a row" })).toBeTruthy();
});

it("shows the goal, the days in a row and the badges", async () => {
    const { container } = open(some());
    expect(screen.queryByText("Your progress starts here")).toBeNull();
    expect(screen.getByText("12 of 30 XP")).toBeTruthy();
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("40");
    expect(screen.getByRole("heading", { name: "1 day in a row" })).toBeTruthy();
    expect(screen.getByText("Earned 25 December 2026")).toBeTruthy();
    expect((await axe(container)).violations).toEqual([]);
});

it("saves the daily goal that the learner picks", () => {
    open(some());
    fireEvent.click(button("10 XP"));
    expect(button("10 XP").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("12 of 10 XP. Goal reached!")).toBeTruthy();
    expect(JSON.parse(saved.get(STORAGE_KEY)!).settings.dailyGoal).toBe(10);
});

it("saves a copy with the day in its name", () => {
    open(some());
    fireEvent.click(button("Save a copy"));
    expect(screen.getByRole("status").textContent).toContain(`sanket-progress-${TODAY}.json`);
});

it("compares a copy with this device, and replaces only after yes", async () => {
    open(some());
    choose(serialize(some({ xp: 99, xpByDay: { [TODAY]: 99 } })));
    const dialog = await screen.findByRole("alertdialog", { name: "Use this copy?" });
    expect(within(dialog).getByText("99 XP")).toBeTruthy();
    expect(within(dialog).getByText("12 XP")).toBeTruthy();
    expect(JSON.parse(saved.get(STORAGE_KEY)!).xp).toBe(12);
    fireEvent.click(within(dialog).getByText("Yes, use the copy"));
    expect(JSON.parse(saved.get(STORAGE_KEY)!).xp).toBe(99);
});

it("changes nothing for a file that is not a copy", async () => {
    open(some());
    choose("not progress");
    expect(await screen.findByText(/Nothing changed\./)).toBeTruthy();
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(JSON.parse(saved.get(STORAGE_KEY)!).xp).toBe(12);
});

it("deletes only after yes, and says what goes", async () => {
    open(some());
    fireEvent.click(button("Delete progress"));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog.textContent).toContain("12 XP, your 1-day streak, 0 signs and 1 badge");
    expect(saved.size).toBe(1);
    fireEvent.click(within(dialog).getByText("Yes, delete everything"));
    expect(saved.size).toBe(0);
    expect(screen.getByText("Your progress is deleted.")).toBeTruthy();
    // The button of the dialog is gone, so the focus needs a new place.
    const start = screen.getByRole("heading", { name: "Your progress starts here" });
    await vi.waitFor(() => expect(document.activeElement).toBe(start));
});

it("opens the delete dialog with the focus on Cancel", async () => {
    open(some());
    fireEvent.click(button("Delete progress"));
    const dialog = await screen.findByRole("alertdialog");
    await vi.waitFor(() =>
        expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Cancel" })),
    );
    expect(within(dialog).getByRole("button", { name: "Save a copy first" })).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: "Yes, delete everything" })).toBeTruthy();
});

it("says when the browser did not delete the progress", async () => {
    open(some());
    canDelete = false;
    fireEvent.click(button("Delete progress"));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByText("Yes, delete everything"));
    expect(
        screen.getByText(
            "The browser did not delete your progress. Clear the data of this site in your browser settings.",
        ),
    ).toBeTruthy();
    expect(screen.queryByText("Your progress is deleted.")).toBeNull();
    expect(saved.has(STORAGE_KEY)).toBe(true);
});

it("keeps progress that it cannot read until the learner decides", async () => {
    open("{broken");
    expect(screen.getByRole("alert").textContent).toContain("We cannot read your saved progress");
    fireEvent.click(button("Save the text"));
    fireEvent.click(button("10 XP"));
    expect(saved.get(STORAGE_KEY)).toBe("{broken");
    choose(serialize(some()));
    const dialog = await screen.findByRole("alertdialog", { name: "Use this copy?" });
    expect(within(dialog).getByText("Progress that we cannot read")).toBeTruthy();
    fireEvent.click(within(dialog).getByText("Yes, use the copy"));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(JSON.parse(saved.get(STORAGE_KEY)!).xp).toBe(12);
});

it("says when the browser does not save", () => {
    open(some());
    canSave = false;
    fireEvent.click(button("10 XP"));
    expect(screen.getByRole("alert").textContent).toContain("Your progress is not saved");
});
