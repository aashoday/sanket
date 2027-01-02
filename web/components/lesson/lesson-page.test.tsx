// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Lesson from "@/app/(site)/learn/[lesson]/page";
import { BUNDLED_COURSE } from "@/lib/content/client";
import type { Content } from "@/lib/content/schema";
import { LessonRunner } from "./lesson-runner";

let content: Content;
vi.mock("@/lib/content/course-server", () => ({ getCourse: async () => ({ content }) }));

/** The bundled course, with an avatar clip for every sign. */
const withClips = (): Content => ({
    ...BUNDLED_COURSE,
    signs: BUNDLED_COURSE.signs.map((sign) => ({
        ...sign,
        clip: { file: `${sign.slug}.glb`, version: 1 },
    })),
});

const open = () =>
    Lesson({
        params: Promise.resolve({ lesson: "greetings-1" }),
        searchParams: Promise.resolve({}),
    });

/** The props of the LessonRunner in the page, or null if the page does not run the lesson. */
function runner(page: React.ReactNode) {
    const child = (page as React.ReactElement<{ children: React.ReactElement }>).props.children;
    return child?.type === LessonRunner
        ? (child.props as React.ComponentProps<typeof LessonRunner>)
        : null;
}

beforeEach(() => {
    content = withClips();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
});
afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
});

it("runs the lesson when every sign has its clip", async () => {
    const props = runner(await open());
    expect(props?.model).toMatch(/\/models\/avatar\/[0-9a-f]+\/noor\.glb$/);
    expect(Object.keys(props?.models ?? {})).toEqual(["noor", "maya", "dev", "kiran", "ayaan"]);
    expect(props?.hello?.clip).toContain("/avatar/clips/hello.glb");
    expect(props?.hello?.reviewed).toBe(false);
    expect(Object.keys(props?.clips ?? {})).toEqual(
        content.lessons.find(({ id }) => id === "greetings-1")!.signs,
    );
});

it("does not score a lesson whose signs the learner cannot see", async () => {
    // The bundled course has no clips yet.
    content = BUNDLED_COURSE;
    const page = await open();
    expect(runner(page)).toBeNull();
    render(page);
    expect(
        screen.getByText("This lesson is not ready yet. We are working on its signs."),
    ).toBeTruthy();
});

it("waits for every sign of the lesson, not only some", async () => {
    const lesson = content.lessons.find(({ id }) => id === "greetings-1")!;
    content = {
        ...content,
        signs: content.signs.map((sign) =>
            sign.slug === lesson.signs[0] ? { ...sign, clip: null } : sign,
        ),
    };
    expect(runner(await open())).toBeNull();
});

it("waits for the avatar model", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    expect(runner(await open())).toBeNull();
});
