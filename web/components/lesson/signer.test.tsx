// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useImperativeHandle } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { SIGNERS, type SignerId } from "@/lib/avatar/address";
import { courseOutline } from "@/lib/course-outline";
import { courseWithClips } from "@/lib/fixtures/course";
import { planLesson } from "@/lib/lesson/plan";
import { seededRandom } from "@/lib/lesson/random";
import { createInitialState } from "@/lib/progress/state";
import { STORAGE_KEY } from "@/lib/progress/storage";
import { ProgressProvider } from "../progress-provider";
import { LessonRunner } from "./lesson-runner";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("@/lib/sound", () => ({
    playCue: vi.fn(),
    playFeather: vi.fn(),
    soundState: () => "off",
    subscribeSound: () => () => {},
}));
// Fake avatars: they show which model and background they got, and need no 3D.
const restart = vi.hoisted(() => vi.fn());
const Fake = vi.hoisted(() => {
    type Props = Record<"label" | "model" | "clip" | "background", string>;
    function FakeAvatar({ ref, ...props }: Props & { ref?: React.RefObject<unknown> }) {
        const { label, model, clip, background } = props;
        useImperativeHandle(ref, () => ({ restart }));
        const data = { "data-model": model, "data-clip": clip, "data-background": background };
        return <div role="img" aria-label={label} {...data} />;
    }
    return FakeAvatar;
});
vi.mock("../avatar/sign-clip", () => ({ SignClip: Fake }));
vi.mock("../avatar/avatar-player", () => ({ AvatarPlayer: Fake }));

const saved = new Map<string, string>();
beforeEach(() => {
    saved.clear();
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
    vi.unstubAllGlobals();
});

const ALL = Object.fromEntries(
    Object.keys(SIGNERS).map((signer) => [signer, `/${signer}.glb`]),
) as Record<SignerId, string>;
const content = courseWithClips();
const LESSONS = content.lessons.map(({ id }) => id);

/** Opens a lesson for a learner who finished the first `done` lessons. */
async function open(at: number, done: number, models: Partial<typeof ALL> = ALL) {
    const lessons = Object.fromEntries(LESSONS.slice(0, done).map((id) => [id, "2026-12-26"]));
    saved.set(STORAGE_KEY, JSON.stringify({ ...createInitialState(), lessons }));
    const lesson = content.lessons[at];
    const signs = lesson.signs.map((slug) => content.signs.find((s) => s.slug === slug)!);
    render(
        <ProgressProvider>
            <main>
                <LessonRunner
                    units={courseOutline(content)}
                    lesson={lesson}
                    signs={signs}
                    clips={Object.fromEntries(lesson.signs.map((slug) => [slug, `/${slug}.glb`]))}
                    model="/noor.glb"
                    models={models}
                    hello={{ clip: "/hello.glb", reviewed: false }}
                    checkerReady={false}
                    random={seededRandom(3)}
                    now={() => new Date(2026, 11, 27, 10)}
                />
            </main>
        </ProgressProvider>,
    );
    await act(async () => {});
    return { lesson, signs, plan: planLesson(lesson, signs, seededRandom(3)) };
}

const click = (role: string, name: string) => fireEvent.click(screen.getByRole(role, { name }));

/** Gives the right answer to every exercise. It returns the models that signed. */
function finish({ signs, plan }: Awaited<ReturnType<typeof open>>) {
    const word = (slug: string) => signs.find((s) => s.slug === slug)!.word;
    const seen = new Set<string | undefined>();
    const look = () => screen.queryAllByRole("img").forEach((img) => seen.add(img.dataset.model));
    for (const exercise of plan.exercises) {
        look();
        if (exercise.kind === "sign-it") {
            click("button", "Skip: I have no camera now");
            continue;
        }
        if (exercise.kind === "which-sign") click("radio", word(exercise.sign));
        else if (exercise.kind === "which-clip") {
            click("radio", `Clip ${exercise.options.indexOf(exercise.sign) + 1}`);
        } else {
            exercise.clips.forEach((clip, i) => {
                click("button", `Clip ${i + 1}`);
                look();
                click("button", word(clip));
            });
        }
        click("button", "Check");
        click("button", "Continue");
    }
    return seen;
}

it("Noor signs the first lesson, and then Maya joins and signs Hello", async () => {
    expect(finish(await open(0, 0))).toEqual(new Set(["/noor.glb"]));
    expect(screen.getByRole("heading", { name: "Maya joins you" })).toBeTruthy();
    expect(screen.getByText("Maya signs your next lesson.")).toBeTruthy();
    expect(screen.getByText("New signer: Maya")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Maya signs “Hello”" }).dataset).toMatchObject({
        model: "/maya.glb",
        clip: "/hello.glb",
        background: SIGNERS.maya.background,
    });
    expect(screen.getByText("Not yet reviewed by a fluent signer")).toBeTruthy();
    // The greeting can end before the learner scrolls to it.
    click("button", "Watch again");
    expect(restart).toHaveBeenCalledOnce();
    expect((await axe(document.body)).violations).toEqual([]);
});

it("the signer who joined signs the whole next lesson, on their own background", async () => {
    const lesson = await open(1, 1);
    const [first] = screen.getAllByRole("img");
    expect(first.dataset.background).toBe(SIGNERS.maya.background);
    expect(finish(lesson)).toEqual(new Set(["/maya.glb"]));
    expect(screen.getByRole("heading", { name: "Dev joins you" })).toBeTruthy();
});

it("brings nobody when the learner repeats a lesson", async () => {
    // Noor signs lesson 1 again, not Maya, who signs the next new lesson.
    expect(finish(await open(0, 1))).toEqual(new Set(["/noor.glb"]));
    expect(screen.getByRole("heading", { name: "Lesson complete" })).toBeTruthy();
    expect(screen.queryByText(/joins you/)).toBeNull();
});

it("brings nobody when all have joined", async () => {
    finish(await open(4, 4));
    expect(screen.queryByText(/joins you/)).toBeNull();
});

it("Noor signs, and nobody joins, when the other avatars are not on the site", async () => {
    const lesson = await open(1, 1, {});
    const [first] = screen.getAllByRole("img");
    expect(first.dataset.background).toBe(SIGNERS.noor.background);
    expect(finish(lesson)).toEqual(new Set(["/noor.glb"]));
    expect(screen.queryByText(/joins you/)).toBeNull();
});
