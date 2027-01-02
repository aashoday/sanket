// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { BUNDLED_COURSE } from "@/lib/content/client";
import { courseOutline } from "@/lib/course-outline";
import type { MatchPairs, SignIt, WhichClip, WhichSign } from "@/lib/lesson/plan";
import { planLesson } from "@/lib/lesson/plan";
import { seededRandom } from "@/lib/lesson/random";
import type { PracticeState } from "@/lib/practice/controller";
import { STORAGE_KEY } from "@/lib/progress/storage";
import { ProgressProvider } from "../progress-provider";
import type { LessonSign } from "./exercise-parts";
import { MatchScreen, SignItScreen, WhichClipScreen, WhichSignScreen } from "./exercises";
import { LessonRunner } from "./lesson-runner";

vi.mock("@/lib/sound", () => ({
    playCue: vi.fn(),
    playFeather: vi.fn(),
    soundState: () => "off",
    subscribeSound: () => () => {},
}));
const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
// The camera check of "Sign it yourself", without a camera or a checker.
const practice = vi.hoisted(() => ({
    state: { step: "camera", handsHidden: false } as PracticeState,
    camera: { status: "ready", tooDark: false } as { status: string; tooDark?: boolean },
    options: [] as unknown[],
}));
vi.mock("../practice/use-practice", () => ({
    usePractice: (_sign: unknown, options: unknown) => {
        practice.options.push(options);
        return {
            camera: practice.camera,
            state: practice.state,
            practice: { turnOn: vi.fn(), record: vi.fn(), retryChecker: vi.fn() },
            videoRef: () => {},
        };
    },
}));
// A fake clip: it shows which clip plays, and needs no 3D. A test can give it a status.
const clipStatus = vi.hoisted(() => ({ report: null as null | ((status: string) => void) }));
vi.mock("../avatar/sign-clip", () => ({
    SignClip: ({
        clip,
        label,
        onStatus,
    }: {
        clip: string;
        label: string;
        onStatus?: (status: string) => void;
    }) => {
        clipStatus.report = onStatus ?? null;
        return <div role="img" aria-label={label} data-clip={clip} />;
    },
}));
// The fake pictures in the answer tiles. Each one can get its own status.
const pictures = vi.hoisted(() => new Map<string, (status: string) => void>());
vi.mock("../avatar/avatar-player", () => ({
    AvatarPlayer: ({
        clip,
        label,
        speed,
        onStatus,
    }: {
        clip: string;
        label: string;
        speed: number;
        onStatus?: (status: string) => void;
    }) => {
        if (onStatus) pictures.set(clip, onStatus);
        return <div role="img" aria-label={label} data-clip={clip} data-speed={speed} />;
    },
}));
/** The picture of this sign now says this status. */
const pictureSays = (slug: string, status: string) =>
    act(() => pictures.get(`/${slug}.glb`)!(status));
const shownClips = () => screen.getAllByRole("img").map((img) => img.dataset.clip);
/** The clip on the screen now says this status, as the real player would. */
const clipSays = (status: string) => act(() => clipStatus.report?.(status));

const saved = new Map<string, string>();
beforeEach(() => {
    saved.clear();
    pictures.clear();
    practice.state = { step: "camera", handsHidden: false };
    practice.camera = { status: "ready", tooDark: false };
    practice.options = [];
    vi.stubGlobal("localStorage", {
        getItem: (key: string) => saved.get(key) ?? null,
        setItem: (key: string, value: string) => void saved.set(key, value),
        removeItem: (key: string) => void saved.delete(key),
    });
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    vi.stubGlobal("scrollTo", vi.fn());
});
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
});

const sign = (slug: string, change: Partial<LessonSign> = {}): LessonSign => ({
    slug,
    word: slug[0].toUpperCase() + slug.slice(1),
    steps: [`Step for ${slug}`],
    clip: `/${slug}.glb`,
    includeClass: null,
    ...change,
});
const SIGNS = new Map(
    [sign("hello"), sign("thanks"), sign("sorry"), sign("please", { clip: null })].map((s) => [
        s.slug,
        s,
    ]),
);
const common = {
    signs: SIGNS,
    model: "/noor.glb",
    locked: false,
    onAnswer: vi.fn(),
    onSkip: vi.fn(),
};
const skipQuestion = () => screen.getByRole("button", { name: "Skip this question" });
const check = () => screen.getByRole("button", { name: "Check" }) as HTMLButtonElement;

describe("Which sign is this?", () => {
    const exercise: WhichSign = {
        kind: "which-sign",
        sign: "thanks",
        options: ["hello", "thanks", "sorry", "please"],
    };

    it("shows the clip without the word, and 4 words as a radio group", async () => {
        const { container } = render(<WhichSignScreen exercise={exercise} {...common} />);
        const clip = screen.getByRole("img");
        expect(clip.dataset.clip).toBe("/thanks.glb");
        expect(clip.getAttribute("aria-label")).not.toContain("Thanks");
        const group = screen.getByRole("radiogroup", { name: "Which sign is this?" });
        expect(
            within(group)
                .getAllByRole("radio")
                .map((radio) => radio.getAttribute("value")),
        ).toEqual(exercise.options);
        expect(check().disabled).toBe(true);
        expect(screen.getByText("Choose an answer first")).toBeTruthy();
        expect((await axe(container)).violations).toEqual([]);
    });

    it("chooses with a number key, shows a tick, and checks", () => {
        render(<WhichSignScreen exercise={exercise} {...common} />);
        fireEvent.keyDown(screen.getByRole("radio", { name: "Hello" }), { key: "2" });
        const chosen = screen.getByRole("radio", { name: "Thanks" }) as HTMLInputElement;
        expect(chosen.checked).toBe(true);
        // The tick is in the place of the number, so the choice is not shown by colour alone.
        expect(chosen.closest("label")?.textContent).toBe("Thanks");
        expect(chosen.closest("label")?.querySelector("svg")).toBeTruthy();
        fireEvent.keyDown(chosen, { key: "9" });
        expect(chosen.checked).toBe(true);
        fireEvent.click(check());
        expect(common.onAnswer).toHaveBeenCalledWith({ kind: "choice", choice: "thanks" });
    });

    it("can change nothing after the answer", () => {
        render(<WhichSignScreen exercise={exercise} {...common} locked />);
        expect(screen.queryByRole("button", { name: "Check" })).toBeNull();
        fireEvent.keyDown(screen.getAllByRole("radio")[0], { key: "1" });
        expect(
            screen.getAllByRole("radio").some((radio) => (radio as HTMLInputElement).checked),
        ).toBe(false);
    });

    it("does not score a guess when the clip did not load, and can skip", async () => {
        const { container } = render(<WhichSignScreen exercise={exercise} {...common} />);
        fireEvent.click(screen.getByRole("radio", { name: "Hello" }));
        clipSays("error");
        expect(screen.queryByRole("button", { name: "Check" })).toBeNull();
        expect(screen.getByText(/A clip did not load, so you cannot answer this one/)).toBeTruthy();
        // The steps would give the answer away, so they stay hidden.
        expect(screen.queryByText("Step for thanks")).toBeNull();
        expect((await axe(container)).violations).toEqual([]);
        fireEvent.click(skipQuestion());
        expect(common.onSkip).toHaveBeenCalledOnce();
        expect(common.onAnswer).not.toHaveBeenCalled();
    });

    it("can check again when “Try again” loads the clip", () => {
        render(<WhichSignScreen exercise={exercise} {...common} />);
        fireEvent.click(screen.getByRole("radio", { name: "Thanks" }));
        clipSays("error");
        // "Try again" loads it again: Check is back, but it waits for the clip.
        clipSays("loading");
        expect(check().disabled).toBe(true);
        clipSays("ready");
        expect(screen.queryByRole("button", { name: "Skip this question" })).toBeNull();
        fireEvent.click(check());
        expect(common.onAnswer).toHaveBeenCalledWith({ kind: "choice", choice: "thanks" });
    });

    it("does not check while the clip still loads, and a slow clip that fails scores nothing", () => {
        render(<WhichSignScreen exercise={exercise} {...common} />);
        clipSays("loading");
        fireEvent.click(screen.getByRole("radio", { name: "Hello" }));
        expect(check().disabled).toBe(true);
        expect(screen.getByText("Wait for the clip to load.")).toBeTruthy();
        fireEvent.click(check());
        clipSays("error");
        expect(screen.queryByRole("button", { name: "Check" })).toBeNull();
        fireEvent.click(skipQuestion());
        expect(common.onAnswer).not.toHaveBeenCalled();
        expect(common.onSkip).toHaveBeenCalledOnce();
    });

    it("can check once the clip has loaded", () => {
        render(<WhichSignScreen exercise={exercise} {...common} />);
        clipSays("loading");
        fireEvent.click(screen.getByRole("radio", { name: "Thanks" }));
        clipSays("playing");
        expect(check().disabled).toBe(false);
        expect(screen.queryByText("Wait for the clip to load.")).toBeNull();
        fireEvent.click(check());
        expect(common.onAnswer).toHaveBeenCalledWith({ kind: "choice", choice: "thanks" });
    });

    it("says that the clip is not ready, without the steps that give the answer", () => {
        render(<WhichSignScreen exercise={{ ...exercise, sign: "please" }} {...common} />);
        expect(screen.getByText("The animation of this sign is not ready yet.")).toBeTruthy();
        expect(screen.queryByText("Step for please")).toBeNull();
        expect(screen.getAllByRole("radio")).toHaveLength(4);
    });
});

describe("Which clip shows the word?", () => {
    const exercise: WhichClip = {
        kind: "which-clip",
        sign: "sorry",
        options: ["sorry", "hello", "please", "thanks"],
    };

    it("names the word, shows every avatar in its own answer, and chooses one", async () => {
        const { container } = render(<WhichClipScreen exercise={exercise} {...common} />);
        expect(screen.getByRole("radiogroup", { name: "Which clip shows “Sorry”?" })).toBeTruthy();
        // "please" has no clip.
        expect(shownClips()).toEqual(["/sorry.glb", "/hello.glb", "/thanks.glb"]);
        expect(screen.queryByRole("button", { name: /^Play/ })).toBeNull();
        // The names do not give the answer away.
        for (const img of screen.getAllByRole("img"))
            expect(img.getAttribute("aria-label")).toMatch(/^The avatar signs clip \d$/);
        expect((await axe(container)).violations).toEqual([]);

        fireEvent.click(screen.getByRole("radio", { name: "Clip 1" }));
        fireEvent.click(check());
        expect(common.onAnswer).toHaveBeenCalledWith({ kind: "choice", choice: "sorry" });
    });

    it("chooses with a press on the avatar, but not after the answer", () => {
        const { rerender } = render(<WhichClipScreen exercise={exercise} {...common} />);
        const radio = (n: number) =>
            screen.getByRole("radio", { name: `Clip ${n}` }) as HTMLInputElement;
        fireEvent.click(screen.getByRole("img", { name: "The avatar signs clip 2" }));
        expect(radio(2).checked).toBe(true);
        rerender(<WhichClipScreen exercise={exercise} {...common} locked />);
        fireEvent.click(screen.getByRole("img", { name: "The avatar signs clip 4" }));
        expect(radio(2).checked).toBe(true);
    });

    it("pauses all avatars, and plays them at half speed", () => {
        render(<WhichClipScreen exercise={exercise} {...common} />);
        const speeds = () => new Set(screen.getAllByRole("img").map((img) => img.dataset.speed));
        expect(speeds()).toEqual(new Set(["1"]));
        fireEvent.click(screen.getByRole("button", { name: "0.5× speed" }));
        expect(speeds()).toEqual(new Set(["0.5"]));
        fireEvent.click(screen.getByRole("button", { name: "Pause" }));
        expect(speeds()).toEqual(new Set(["0"]));
        fireEvent.click(screen.getByRole("button", { name: "Pause" }));
        expect(speeds()).toEqual(new Set(["0.5"]));
    });

    it("does not check until every clip has loaded", () => {
        render(<WhichClipScreen exercise={exercise} {...common} />);
        fireEvent.click(screen.getByRole("radio", { name: "Clip 1" }));
        for (const slug of ["sorry", "hello", "thanks"]) pictureSays(slug, "loading");
        pictureSays("sorry", "playing");
        pictureSays("thanks", "playing");
        expect(check().disabled).toBe(true);
        expect(screen.getByText("Wait for the clips to load.")).toBeTruthy();
        expect(skipQuestion()).toBeTruthy();
        pictureSays("hello", "playing");
        expect(check().disabled).toBe(false);
    });

    it("offers a skip, not a guess, while one of the clips did not load", () => {
        render(<WhichClipScreen exercise={exercise} {...common} />);
        fireEvent.click(screen.getByRole("radio", { name: "Clip 1" }));
        pictureSays("hello", "error");
        // Another clip does not mend clip 2.
        pictureSays("thanks", "playing");
        expect(screen.queryByRole("button", { name: "Check" })).toBeNull();
        fireEvent.click(skipQuestion());
        expect(common.onSkip).toHaveBeenCalledOnce();
        // "Try again" on the picture loads it.
        pictureSays("hello", "loading");
        pictureSays("hello", "playing");
        fireEvent.click(check());
        expect(common.onAnswer).toHaveBeenCalledWith({ kind: "choice", choice: "sorry" });
    });

    it("shows the written steps of a clip that is not ready", () => {
        render(<WhichClipScreen exercise={exercise} {...common} />);
        expect(screen.getByText("The animation of this sign is not ready yet.")).toBeTruthy();
        expect(screen.getByText("Step for please")).toBeTruthy();
    });
});

describe("Match the pairs", () => {
    const exercise: MatchPairs = {
        kind: "match",
        signs: ["hello", "thanks", "sorry"],
        clips: ["thanks", "sorry", "hello"],
        words: ["hello", "sorry", "thanks"],
    };

    it("pairs a clip with a word, and says each pair in words", async () => {
        const { container } = render(<MatchScreen exercise={exercise} {...common} />);
        expect(screen.getByText("Tap a clip, then tap its word.")).toBeTruthy();
        // A word needs a clip first.
        expect((screen.getByRole("button", { name: "Hello" }) as HTMLButtonElement).disabled).toBe(
            true,
        );
        fireEvent.click(screen.getByRole("button", { name: "Clip 1" }));
        expect(screen.getByRole("button", { name: "Clip 1" }).getAttribute("aria-pressed")).toBe(
            "true",
        );
        expect(shownClips()).toEqual(["/thanks.glb", "/sorry.glb", "/hello.glb"]);
        expect(screen.getByText("Now tap the word for Clip 1.")).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Thanks" }));
        expect(screen.getByRole("button", { name: "Clip 1, matched with Thanks" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "Thanks, matched with Clip 1" })).toBeTruthy();
        expect(screen.getByText(/^1 of 3 pairs matched/)).toBeTruthy();
        expect(check().disabled).toBe(true);
        expect((await axe(container)).violations).toEqual([]);
    });

    it("starts a pair with a press on the avatar", () => {
        render(<MatchScreen exercise={exercise} {...common} />);
        fireEvent.click(screen.getByRole("img", { name: "The avatar signs Clip 2" }));
        fireEvent.click(screen.getByRole("button", { name: "Sorry" }));
        expect(screen.getByRole("button", { name: "Clip 2, matched with Sorry" })).toBeTruthy();
    });

    it("does not check while a clip still loads", () => {
        render(<MatchScreen exercise={exercise} {...common} />);
        for (const [clip, word] of [
            ["Clip 1", "Thanks"],
            ["Clip 2", "Sorry"],
            ["Clip 3", "Hello"],
        ]) {
            fireEvent.click(screen.getByRole("button", { name: clip }));
            fireEvent.click(screen.getByRole("button", { name: word }));
        }
        pictureSays("sorry", "loading");
        expect(check().disabled).toBe(true);
        pictureSays("sorry", "playing");
        expect(check().disabled).toBe(false);
    });

    it("offers a skip, not a guess, when a clip did not load", () => {
        render(<MatchScreen exercise={exercise} {...common} />);
        pictureSays("thanks", "error");
        expect(screen.queryByRole("button", { name: "Check" })).toBeNull();
        fireEvent.click(skipQuestion());
        expect(common.onSkip).toHaveBeenCalledOnce();
    });

    it("gives all pairs to the engine, also wrong ones", () => {
        render(<MatchScreen exercise={exercise} {...common} />);
        for (const [clip, word] of [
            ["Clip 1", "Thanks"],
            ["Clip 2", "Hello"],
            ["Clip 3", "Sorry"],
        ]) {
            fireEvent.click(screen.getByRole("button", { name: clip }));
            fireEvent.click(screen.getByRole("button", { name: word }));
        }
        fireEvent.click(check());
        const [[answer]] = common.onAnswer.mock.calls;
        expect(answer.kind).toBe("match");
        expect([...answer.pairs].sort()).toEqual([
            ["hello", "sorry"],
            ["sorry", "hello"],
            ["thanks", "thanks"],
        ]);
    });
});

describe("Sign it yourself", () => {
    const exercise: SignIt = { kind: "sign-it", sign: "please" };

    it("shows the word, the steps when there is no clip, and always a skip", async () => {
        const onSkip = vi.fn();
        const { container } = render(
            <SignItScreen exercise={exercise} {...common} onSkip={onSkip} checkerReady={false} />,
        );
        expect(screen.getByText("Please")).toBeTruthy();
        expect(screen.getByText("Step for please")).toBeTruthy();
        expect(
            screen.getByRole("heading", { name: "The camera check is not ready yet" }),
        ).toBeTruthy();
        expect((await axe(container)).violations).toEqual([]);
        fireEvent.click(screen.getByRole("button", { name: "Skip: I have no camera now" }));
        expect(onSkip).toHaveBeenCalledOnce();
    });

    const ready = {
        ...common,
        signs: new Map([["please", sign("please", { includeClass: "60. Please" })]]),
    };

    it("checks with the camera, does not save it as Practice, and answers once", () => {
        const onAnswer = vi.fn();
        const screenFor = () => (
            <SignItScreen
                exercise={exercise}
                {...ready}
                onAnswer={onAnswer}
                onSkip={vi.fn()}
                checkerReady
            />
        );
        const { rerender } = render(screenFor());
        expect(screen.getByRole("button", { name: "Skip: I have no camera now" })).toBeTruthy();
        expect(practice.options).toContainEqual({ save: false });
        expect(onAnswer).not.toHaveBeenCalled();

        practice.state = { step: "result", result: { outcome: "looks_like", earned: 0 } };
        rerender(screenFor());
        expect(onAnswer).toHaveBeenCalledExactlyOnceWith({
            kind: "sign-it",
            outcome: "looks_like",
        });

        // The same result again, for example after a new render, is not a second answer.
        rerender(screenFor());
        expect(onAnswer).toHaveBeenCalledOnce();
    });

    it.each(["asking", "blocked"])(
        "does not leave the lesson from the camera card (%s), and can skip",
        (status) => {
            practice.camera = { status };
            const onSkip = vi.fn();
            const { container } = render(
                <SignItScreen exercise={exercise} {...ready} onSkip={onSkip} checkerReady />,
            );
            expect(
                screen.getByRole("heading", {
                    name: status === "asking" ? "Sanket needs your camera" : "Camera is blocked",
                }),
            ).toBeTruthy();
            expect(container.querySelector('a[href="/learn"]')).toBeNull();
            expect(screen.queryByRole("link")).toBeNull();
            fireEvent.click(screen.getByRole("button", { name: "Skip: I have no camera now" }));
            expect(onSkip).toHaveBeenCalledOnce();
        },
    );

    it("says when the checker cannot see both hands", () => {
        practice.state = { step: "camera", handsHidden: true };
        render(<SignItScreen exercise={exercise} {...ready} onSkip={vi.fn()} checkerReady />);
        expect(screen.getByText("We can’t see both hands")).toBeTruthy();
    });
});

describe("LessonRunner", () => {
    const content = BUNDLED_COURSE;
    const lesson = content.lessons.find(({ id }) => id === "greetings-1")!;
    const signs = lesson.signs.map((slug) => content.signs.find((s) => s.slug === slug)!);
    const clips = Object.fromEntries(lesson.signs.map((slug) => [slug, `/clips/${slug}.glb`]));
    const word = (slug: string) => signs.find((s) => s.slug === slug)!.word;
    const seed = 3;

    const runLesson = async (lessonSigns = signs) => {
        render(
            <ProgressProvider>
                <main>
                    <LessonRunner
                        units={courseOutline(content)}
                        lesson={lesson}
                        signs={lessonSigns}
                        clips={clips}
                        model="/noor.glb"
                        checkerReady={false}
                        random={seededRandom(seed)}
                        now={() => new Date(2026, 11, 27, 10)}
                    />
                </main>
            </ProgressProvider>,
        );
        await act(async () => {});
    };

    it("runs a whole lesson with right answers and saves it", async () => {
        const plan = planLesson(lesson, signs, seededRandom(seed));
        const kinds = new Set(plan.exercises.map(({ kind }) => kind));
        expect(kinds).toEqual(new Set(["which-sign", "which-clip", "match", "sign-it"]));
        const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
        await runLesson();

        for (const [i, exercise] of plan.exercises.entries()) {
            expect(screen.getByText(`${i + 1} of 8`)).toBeTruthy();
            // After Continue or Skip, the focus is on the heading of the new exercise.
            if (i > 0)
                expect(document.activeElement).toBe(screen.getByRole("heading", { level: 1 }));
            if (exercise.kind === "sign-it") {
                fireEvent.click(screen.getByRole("button", { name: "Skip: I have no camera now" }));
                continue;
            }
            if (exercise.kind === "which-sign") {
                fireEvent.click(screen.getByRole("radio", { name: word(exercise.sign) }));
            } else if (exercise.kind === "which-clip") {
                const n = exercise.options.indexOf(exercise.sign) + 1;
                fireEvent.click(screen.getByRole("radio", { name: `Clip ${n}` }));
            } else {
                for (const clip of exercise.clips) {
                    fireEvent.click(
                        screen.getByRole("button", {
                            name: `Clip ${exercise.clips.indexOf(clip) + 1}`,
                        }),
                    );
                    fireEvent.click(screen.getByRole("button", { name: word(clip) }));
                }
            }
            fireEvent.click(check());
            const heading = screen.getByRole("heading", { name: "Correct!" });
            expect(document.activeElement).toBe(heading);
            fireEvent.click(screen.getByRole("button", { name: "Continue" }));
        }

        expect(screen.getByRole("heading", { name: "Lesson complete" })).toBeTruthy();
        // The header is back, and there is nothing to lose.
        expect(document.querySelector("[data-full-screen]")).toBeNull();
        expect(closeTab()).toBe(false);
        // The extra entry of the Back question is gone, so one Back leaves the lesson.
        expect(back).toHaveBeenCalledOnce();
        const progress = JSON.parse(saved.get(STORAGE_KEY)!);
        expect(progress.lessons["greetings-1"]).toBe("2026-12-27");
        expect(progress.xp).toBeGreaterThan(0);
    });

    it("shows the right answer after a wrong one, plays it again, and brings it back", async () => {
        const plan = planLesson(lesson, signs, seededRandom(seed));
        const first = plan.exercises[0] as WhichSign;
        await runLesson();
        const wrong = first.options.find((slug) => slug !== first.sign)!;
        fireEvent.click(screen.getByRole("radio", { name: word(wrong) }));
        fireEvent.click(check());
        expect(screen.getByRole("heading", { name: "Not this time" })).toBeTruthy();
        expect(screen.getByText(new RegExp(`You chose “${word(wrong)}”`))).toBeTruthy();
        expect(screen.getByText("1 of 9")).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: "Watch again" }));
        const again = screen.getByRole("img", { name: `The avatar signs “${word(first.sign)}”` });
        expect(again.dataset.clip).toBe(`/clips/${first.sign}.glb`);

        fireEvent.click(screen.getByRole("button", { name: "Continue" }));
        expect(screen.getByText("2 of 9")).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Watch again" })).toBeNull();
    });

    it("skips a question whose clip did not load, and goes on", async () => {
        await runLesson();
        expect(screen.getByText("1 of 8")).toBeTruthy();
        clipSays("error");
        fireEvent.click(skipQuestion());
        expect(screen.getByText("2 of 8")).toBeTruthy();
        expect(screen.queryByRole("heading", { name: "Not this time" })).toBeNull();
    });

    const leaveButton = () => screen.getByRole("button", { name: "Leave the lesson" });
    const answer = () => {
        fireEvent.click(screen.getAllByRole("radio")[0]);
        fireEvent.click(check());
    };
    const closeTab = () => {
        const event = new Event("beforeunload", { cancelable: true });
        window.dispatchEvent(event);
        return event.defaultPrevented;
    };

    it("fills the screen until the lesson is complete", async () => {
        await runLesson();
        expect(document.querySelector("[data-full-screen]")).toBeTruthy();
    });

    it("leaves at once when there is no answer to lose", async () => {
        await runLesson();
        expect(closeTab()).toBe(false);
        fireEvent.click(leaveButton());
        expect(screen.queryByRole("alertdialog")).toBeNull();
        expect(router.replace).toHaveBeenCalledExactlyOnceWith("/learn");
    });

    it("asks before it leaves with answers that are not saved", async () => {
        await runLesson();
        answer();
        expect(closeTab()).toBe(true);
        fireEvent.click(leaveButton());
        const dialog = screen.getByRole("alertdialog", { name: "Leave the lesson?" });
        fireEvent.click(within(dialog).getByRole("button", { name: "Stay here" }));
        expect(router.replace).not.toHaveBeenCalled();
    });

    /** The pages before the lesson, and then the lesson with one answer. */
    const openFrom = async (...pages: string[]) => {
        for (const page of [...pages, "/lesson"]) window.history.pushState(null, "", page);
        router.replace.mockImplementationOnce((page) =>
            window.history.replaceState(null, "", page),
        );
        await runLesson();
        answer();
    };
    const sayYes = async () => {
        const dialog = await screen.findByRole("alertdialog", { name: "Leave the lesson?" });
        fireEvent.click(within(dialog).getByRole("button", { name: "Leave the lesson" }));
    };
    const back = async () => {
        const moved = new Promise((done) =>
            window.addEventListener("popstate", done, { once: true }),
        );
        act(() => window.history.back());
        await act(() => moved);
    };
    const page = () => window.location.pathname;

    it("goes to Learn from the close button, and Back does not open the lesson again", async () => {
        await openFrom("/progress");
        fireEvent.click(leaveButton());
        await sayYes();
        await waitFor(() => expect(page()).toBe("/learn"));
        expect(router.replace).toHaveBeenCalledExactlyOnceWith("/learn");
        expect(closeTab()).toBe(false);
        cleanup();
        await back();
        expect(page()).toBe("/progress");
    });

    it("goes to the page before the lesson after Back", async () => {
        await openFrom("/", "/progress");
        await back();
        expect(page()).toBe("/lesson");
        await sayYes();
        await waitFor(() => expect(page()).toBe("/progress"));
        expect(router.replace).not.toHaveBeenCalled();
    });

    it("goes to Learn from the close button, also after a Back that the learner cancelled", async () => {
        await openFrom("/progress");
        await back();
        const dialog = await screen.findByRole("alertdialog");
        fireEvent.click(within(dialog).getByRole("button", { name: "Stay here" }));
        fireEvent.click(leaveButton());
        await sayYes();
        await waitFor(() => expect(page()).toBe("/learn"));
    });

    it("goes to Learn after Back when there is no page before the lesson", async () => {
        await openFrom();
        await back();
        const length = vi.spyOn(window.history, "length", "get").mockReturnValue(2);
        await sayYes();
        await waitFor(() => expect(page()).toBe("/learn"));
        length.mockRestore();
    });

    it("asks when the learner presses Back", async () => {
        await runLesson();
        answer();
        act(() => void window.dispatchEvent(new PopStateEvent("popstate")));
        expect(screen.getByRole("alertdialog", { name: "Leave the lesson?" })).toBeTruthy();
        expect(router.replace).not.toHaveBeenCalled();
    });

    it("adds nothing to the history when the learner jumps to another page", async () => {
        window.history.replaceState(null, "", "/lesson");
        await runLesson();
        const lessonPage = window.location.href;
        answer();
        window.history.replaceState(null, "", "/learn");
        const push = vi.spyOn(window.history, "pushState");
        act(() => void window.dispatchEvent(new PopStateEvent("popstate")));
        expect(push).not.toHaveBeenCalled();
        push.mockRestore();
        window.history.replaceState(null, "", lessonPage);
    });

    it("says that a signer has not reviewed the signs of the lesson yet", async () => {
        await runLesson();
        expect(screen.getByText("Not yet reviewed by a fluent signer")).toBeTruthy();
        expect(screen.queryByText("Reviewed by a signer")).toBeNull();
    });

    it("says when a signer approved every sign of the lesson", async () => {
        await runLesson(signs.map((sign) => ({ ...sign, status: "approved" as const })));
        expect(screen.getByText("Reviewed by a signer")).toBeTruthy();
        cleanup();
        // One sign that is not approved yet is enough for the grey chip.
        await runLesson(signs.map((sign, i) => ({ ...sign, status: i ? "approved" : "draft" })));
        expect(screen.getByText("Not yet reviewed by a fluent signer")).toBeTruthy();
    });

    it("waits for the progress before it plans the lesson", () => {
        // The server knows no progress, and the plan is random, so it shows only a short wait.
        const html = renderToString(
            <ProgressProvider>
                <LessonRunner
                    units={courseOutline(content)}
                    lesson={lesson}
                    signs={signs}
                    clips={{}}
                    model={null}
                    checkerReady={false}
                />
            </ProgressProvider>,
        );
        expect(html).toContain("Getting the lesson ready…");
        expect(html).not.toContain("of 8");
    });
});
