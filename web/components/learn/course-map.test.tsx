// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { COURSE_UNITS } from "@/lib/course-outline";
import { localDay } from "@/lib/progress/day";
import { createInitialState, type ProgressState } from "@/lib/progress/state";
import { STORAGE_KEY } from "@/lib/progress/storage";
import { ProgressProvider } from "../progress-provider";
import { CourseMap } from "./course-map";

const TODAY = localDay(new Date());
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
const lesson = (title: string) => screen.getByRole("link", { name: new RegExp(`^${title} `) });
const litFeathers = () =>
    screen.getByRole("img").querySelectorAll('use:not([href="#feather-night-off"])');

it("opens every lesson, in the order of the course", () => {
    render(map());
    const links = within(document.body)
        .getAllByRole("listitem")
        .map((item) => within(item).getByRole("link").getAttribute("href"));
    expect(links).toEqual(LESSONS.map(({ id }) => `/learn/${id}`));
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
        "Greetings",
        "Family",
        "Colours",
        "Days",
        "Today",
    ]);
});

it("starts a new learner at lesson 1", async () => {
    const { container } = render(map());
    expect(heading()).toBe("0 of 40 feathers lit");
    expect(litFeathers()).toHaveLength(0);
    expect(screen.getByRole("link", { name: "Start lesson 1" }).getAttribute("href")).toBe(
        "/learn/greetings-1",
    );
    expect(lesson("Greetings 1").textContent).toContain("Start here");
    expect(lesson("Greetings 2").textContent).toContain("4 signs");
    expect((await axe(container)).violations).toEqual([]);
});

it("shows what is done, what is next and what happened today", async () => {
    saved.set(STORAGE_KEY, JSON.stringify(some()));
    const { container } = render(map());
    expect(heading()).toBe("6 of 40 feathers lit");
    expect(litFeathers()).toHaveLength(6);
    expect(lesson("Greetings 1").textContent).toContain("Done");
    expect(lesson("Greetings 2").textContent).toContain("1 of 4 signs");
    expect(lesson("Family 1").textContent).toContain("5 signs");
    screen.getByRole("link", { name: "Continue Greetings 2" });
    const today = within(screen.getByRole("complementary", { name: "Today" }));
    today.getByText("15 of 30 XP");
    today.getByText("1 day in a row");
    expect(today.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("50");
    expect((await axe(container)).violations).toEqual([]);
});

it("suggests no lesson before the progress is loaded", () => {
    const html = renderToString(map());
    expect(html).toContain("/learn/days-2");
    expect(html).not.toContain("Start here");
    expect(html).toMatch(/class="invisible">0<\/span>/);
});

it("says once that no sign is reviewed", () => {
    render(map());
    expect(screen.getAllByText("Not yet reviewed by a fluent signer")).toHaveLength(1);
});

it("labels every lesson when a signer approved one", () => {
    render(map({ reviewed: ["greetings-1"] }));
    expect(lesson("Greetings 1").textContent).toContain("Reviewed by a signer");
    expect(screen.getAllByText("Not yet reviewed by a fluent signer")).toHaveLength(7);
});

it("says when the lessons are the ones that came with the site", () => {
    const { rerender } = render(map());
    expect(screen.queryByText(/came with the site/)).toBeNull();
    rerender(map({ source: "bundled" }));
    screen.getByText(/came with the site/);
});
