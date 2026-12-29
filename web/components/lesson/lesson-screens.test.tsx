// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { unitsWithClips } from "@/lib/fixtures/course";
import type { FeedbackText } from "@/lib/lesson/feedback";
import { finishLesson } from "@/lib/lesson/finish";
import type { LessonResult, Outcome } from "@/lib/lesson/run";
import { createInitialState, type ProgressState } from "@/lib/progress/state";
import { playCue } from "@/lib/sound";
import { FeedbackCard } from "./feedback-card";
import { LessonComplete } from "./lesson-complete";

const COURSE_UNITS = unitsWithClips();

vi.mock("@/lib/sound", () => ({ playCue: vi.fn(), playFeather: vi.fn() }));

beforeEach(() => {
    // The numbers count up. With reduced motion they are right at once.
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    vi.stubGlobal("scrollTo", vi.fn());
});
afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
});

describe("FeedbackCard", () => {
    const actions = { onContinue: vi.fn(), onWatchAgain: vi.fn() };
    const show = (text: Partial<FeedbackText>) =>
        render(
            <FeedbackCard
                text={{
                    result: "right",
                    heading: "Correct!",
                    body: "Text.",
                    lights: null,
                    ...text,
                }}
                colour="teal"
                {...actions}
            />,
        );
    const buttons = () => screen.getAllByRole("button").map((button) => button.textContent);

    it("moves the focus to the heading, which a screen reader reads with the text", () => {
        show({});
        const heading = screen.getByRole("heading", { name: "Correct!" });
        expect(document.activeElement).toBe(heading);
        const text = document.getElementById(heading.getAttribute("aria-describedby")!);
        expect(text?.textContent).toBe("Text.");
    });

    it("right: continues, and lights a feather only for a new sign", () => {
        const { unmount } = show({ lights: "hello" });
        expect(buttons()).toEqual(["Continue"]);
        expect(screen.getByTestId("new-feather")).toBeTruthy();
        expect(playCue).toHaveBeenCalledWith("right", 5);
        fireEvent.click(screen.getByRole("button", { name: "Continue" }));
        expect(actions.onContinue).toHaveBeenCalledOnce();
        unmount();

        show({});
        expect(screen.queryByTestId("new-feather")).toBeNull();
        expect(playCue).toHaveBeenLastCalledWith("right", undefined);
    });

    it("wrong: can watch the sign again", () => {
        show({ result: "wrong", heading: "Not this time" });
        expect(buttons()).toEqual(["Watch again", "Continue"]);
        expect(playCue).toHaveBeenCalledWith("not-this-time", undefined);
        fireEvent.click(screen.getByRole("button", { name: "Watch again" }));
        expect(actions.onWatchAgain).toHaveBeenCalledOnce();
        expect(actions.onContinue).not.toHaveBeenCalled();
    });

    it.each(["right", "wrong", "unsure"] as const)(
        "has no accessibility errors: %s",
        async (result) => {
            const { container } = show({ result });
            expect((await axe(container)).violations).toEqual([]);
        },
    );
});

describe("LessonComplete", () => {
    const UNIT = COURSE_UNITS[0];
    const LESSON = UNIT.lessons[0];
    const SIGNS = LESSON.signs.map(({ slug }) => slug);
    const TODAY = "2026-12-26";

    const result = (outcome: Outcome, missed: string[], right: string[]): LessonResult => ({
        lessonId: LESSON.id,
        exercises: Array(8).fill({ kind: "which-sign", signs: [SIGNS[0]], outcome }),
        firstTimeRight: outcome === "right" ? 8 : 0,
        unsure: 0,
        skipped: 0,
        missed,
        right,
    });
    function show(before: ProgressState, given: LessonResult, canPractise = true) {
        const { state, earned } = finishLesson(before, given, TODAY);
        const view = render(
            <main>
                <LessonComplete
                    units={COURSE_UNITS}
                    lesson={LESSON}
                    state={state}
                    earned={earned}
                    today={TODAY}
                    missed={given.missed}
                    canPractise={canPractise}
                />
            </main>,
        );
        return { state, earned, ...view };
    }
    const text = () => document.body.textContent;
    const items = () => screen.getAllByRole("listitem").map((item) => item.textContent);

    it("shows the numbers that the progress received", async () => {
        const before = {
            ...createInitialState(),
            xp: 100,
            xpByDay: { "2026-12-25": 96, [TODAY]: 4 },
        };
        const { state } = show(before, result("right", [], SIGNS));
        expect(state.xpByDay[TODAY]).toBe(24);
        expect(items()).toContain("+0+20 XP");
        expect(items()).toContain("2 days in a row");
        expect(text()).toContain("24 of 30 XP");
        expect(screen.getByRole("img").getAttribute("aria-label")).toContain("5 of 40");
        expect(text()).toContain("Five new feathers: “Hello”");
        expect(text()).toContain("That makes 5 of 40.");
        expect(text()).toContain("New badge: First lesson");
        expect(document.activeElement?.textContent).toBe("Lesson complete");
        expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
        expect(playCue).toHaveBeenCalledWith("lesson-complete");
        const ring = await screen.findByRole("progressbar", { name: "Daily goal" });
        await vi.waitFor(() => expect(ring.textContent).toBe("80%"));
        expect(items()).toContain("+20+20 XP");
    });

    it("goes to the next lesson, and to Practice with the signs of this one", () => {
        show(createInitialState(), result("right", [], SIGNS));
        const link = (name: string) => screen.getByRole("link", { name }).getAttribute("href");
        expect(link("Next lesson")).toBe(`/learn/${UNIT.lessons[1].id}`);
        expect(link("Practise these signs")).toBe(`/practice?lesson=${LESSON.id}`);
    });

    it("has no Practice link when the camera can check none of the signs", () => {
        show(createInitialState(), result("right", [], SIGNS), false);
        expect(screen.queryByRole("link", { name: "Practise these signs" })).toBeNull();
    });

    it("goes to all lessons when every lesson is done", () => {
        const lessons = Object.fromEntries(
            COURSE_UNITS.flatMap((unit) => unit.lessons).map(({ id }) => [id, TODAY]),
        );
        show({ ...createInitialState(), lessons }, result("right", [], SIGNS));
        const link = screen.getByRole("link", { name: "See all lessons" });
        expect(link.getAttribute("href")).toBe("/learn");
    });

    it("says for each sign if it is new, missed or not learned", () => {
        const known = { firstSeen: TODAY, lastSeen: TODAY, correct: 1, box: 1 };
        const before = { ...createInitialState(), signs: { [SIGNS[0]]: known } };
        show(before, result("wrong", [SIGNS[1], SIGNS[2]], [SIGNS[0], SIGNS[1], SIGNS[3]]));
        const [a, b, c, d] = items().slice(-5);
        expect(a).toContain("You know this one");
        expect(b).toContain("Look at this one again soon");
        expect(c).toContain("Not learned yet");
        expect(d).toContain("New");
        expect(text()).toContain("Two new feathers");
    });

    it("has no new feathers and no badge the second time", () => {
        const first = finishLesson(createInitialState(), result("right", [], SIGNS), TODAY).state;
        show(first, result("right", [], SIGNS));
        expect(text()).toContain("You practised signs that you know. 5 of 40 feathers are lit.");
        expect(text()).not.toContain("New badge");
        expect(text()).toContain("Goal reached!");
    });

    it("has no accessibility errors", async () => {
        const { container } = show(createInitialState(), result("right", [], SIGNS));
        expect((await axe(container)).violations).toEqual([]);
    });
});
