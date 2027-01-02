// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { unitsWithClips } from "@/lib/fixtures/course";
import { localDay } from "@/lib/progress/day";
import { createInitialState, type ProgressState } from "@/lib/progress/state";
import { STORAGE_KEY } from "@/lib/progress/storage";
import { ProgressProvider } from "../progress-provider";
import { CourseMap } from "./course-map";

const TODAY = localDay(new Date());
const COURSE_UNITS = unitsWithClips();
/** As on the site now: Colours and Days have no clips. */
const SOME = unitsWithClips(["greetings-1", "greetings-2", "family-1", "family-2"]);
const LESSONS = COURSE_UNITS.flatMap(({ lessons }) => lessons);
let saved: Map<string, string>;

beforeEach(() => {
    saved = new Map();
    vi.stubGlobal("localStorage", {
        getItem: (key: string) => saved.get(key) ?? null,
        setItem: (key: string, value: string) => void saved.set(key, value),
        removeItem: (key: string) => void saved.delete(key),
    });
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const map = (props: Partial<React.ComponentProps<typeof CourseMap>> = {}) => (
    <ProgressProvider>
        <CourseMap units={COURSE_UNITS} reviewed={[]} source="remote" {...props} />
    </ProgressProvider>
);

/** Greetings 1 is finished. In Greetings 2, one sign is known and one was only seen. */
const some = (): ProgressState => {
    const sign = (correct: number) => ({ firstSeen: TODAY, lastSeen: TODAY, correct, box: 1 });
    return {
        ...createInitialState(),
        xp: 15,
        xpByDay: { [TODAY]: 15 },
        signs: Object.fromEntries([
            ...LESSONS[0].signs.map(({ slug }) => [slug, sign(1)]),
            ["good-morning", sign(1)],
            ["good-night", sign(0)],
        ]),
        lessons: { "greetings-1": TODAY },
    };
};

const heading = () => screen.getByRole("heading", { level: 1 }).textContent;
const card = (goal: string) =>
    screen.getByRole("heading", { level: 2, name: goal }).closest("li")!.textContent;
const links = () =>
    screen
        .getAllByRole("link")
        .map((link) => link.getAttribute("href"))
        .filter((href) => href?.startsWith("/learn/"));
const litFeathers = () =>
    screen
        .getByRole("img", { name: /^Mor, a blue peacock/ })
        .querySelectorAll('use:not([href="#feather-night-off"])');

it("opens every lesson that is ready, in the order of the course", () => {
    render(map());
    expect(links()).toEqual(["/learn/greetings-1", ...LESSONS.map(({ id }) => `/learn/${id}`)]);
    expect(screen.queryByText("Coming soon")).toBeNull();
});

it("says which lessons are not ready, and never links to them", async () => {
    const { container } = render(map({ units: SOME }));
    expect(new Set(links())).toEqual(
        new Set(["greetings-1", "greetings-2", "family-1", "family-2"].map((id) => `/learn/${id}`)),
    );
    expect(screen.getAllByText("Coming soon")).toHaveLength(4);
    expect(card("Name your first colours")).toContain("Coming soon");
    expect(card("Name your first colours")).toContain("Colours 1: Red, Green");
    expect((await axe(container)).violations).toEqual([]);
});

it("offers Practice when every ready lesson is finished", () => {
    const lessons = Object.fromEntries(LESSONS.slice(0, 4).map(({ id }) => [id, TODAY]));
    saved.set(STORAGE_KEY, JSON.stringify({ ...createInitialState(), lessons }));
    render(map({ units: SOME }));
    expect(heading()).toBe("Learn: You finished every lesson that is ready");
    const link = screen.getByRole("link", { name: "Practise a sign" });
    expect(link.getAttribute("href")).toBe("/practice");
    expect(screen.queryByText("Next")).toBeNull();
});

it("starts a new learner at lesson 1", async () => {
    const { container } = render(map());
    expect(heading()).toBe("Learn: Say hello");
    screen.getByText("Next lesson: 5 new feathers");
    screen.getByText("0 of 40 feathers lit.");
    expect(litFeathers()).toHaveLength(0);
    expect(screen.getByRole("link", { name: "Start" }).getAttribute("href")).toBe(
        "/learn/greetings-1",
    );
    // A new visitor has no XP and no days yet.
    expect(screen.queryByRole("complementary", { name: "Today" })).toBeNull();
    expect(card("Say hello")).toMatch(/Next$/);
    expect(card("Say good morning")).toMatch(/4 signs$/);
    expect((await axe(container)).violations).toEqual([]);
});

it("shows what is done, what is next and what happened today", async () => {
    saved.set(STORAGE_KEY, JSON.stringify(some()));
    const { container } = render(map());
    expect(heading()).toBe("Learn: Say good morning");
    screen.getByText("6 of 40 feathers lit.");
    expect(litFeathers()).toHaveLength(6);
    expect(card("Say hello")).toMatch(/Done$/);
    expect(card("Say good morning")).toMatch(/1 of 4 signs$/);
    expect(card("Name your family")).toMatch(/5 signs$/);
    expect(screen.getByRole("link", { name: "Continue" }).getAttribute("href")).toBe(
        "/learn/greetings-2",
    );
    const today = within(screen.getByRole("complementary", { name: "Today" }));
    today.getByText("15 of 30 XP");
    today.getByText("1 day in a row");
    expect(today.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("50");
    expect((await axe(container)).violations).toEqual([]);
});

it("suggests no lesson before the progress is loaded", () => {
    const html = renderToString(map());
    expect(html).toContain("/learn/days-2");
    expect(html).not.toContain(">Next<");
    expect(html).toMatch(/class="invisible">Say hello<\/span>/);
});

it("says once that no sign is reviewed", () => {
    render(map());
    expect(screen.getAllByText("Not yet reviewed by a fluent signer")).toHaveLength(1);
});

it("labels every lesson when a signer approved one", () => {
    render(map({ reviewed: ["greetings-1"] }));
    expect(card("Say hello")).toContain("Reviewed by a signer");
    expect(screen.getAllByText("Not yet reviewed by a fluent signer")).toHaveLength(7);
});

it("says when the lessons are the ones that came with the site", () => {
    const { rerender } = render(map());
    expect(screen.queryByText(/came with the site/)).toBeNull();
    rerender(map({ source: "bundled" }));
    screen.getByText(/came with the site/);
});
