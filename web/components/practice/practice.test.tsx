// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import Practice from "@/app/(site)/practice/page";
import { ProgressProvider } from "@/components/progress-provider";
import course from "@/content/course.json";
import type { CaptureState } from "@/lib/capture/controller";
import { contentSchema } from "@/lib/content/schema";
import type { PracticeState } from "@/lib/practice/controller";
import { practiceUnits } from "@/lib/practice/signs";
import type { PracticeOutcome } from "@/lib/progress/state";
import { createInitialState } from "@/lib/progress/state";
import { STORAGE_KEY } from "@/lib/progress/storage";
import { playCue } from "@/lib/sound";
import { SignPicker } from "./sign-picker";
import { SignPractice } from "./sign-practice";
import { usePractice } from "./use-practice";

vi.mock("./use-practice", () => ({ usePractice: vi.fn() }));
let address = "";
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(address) }));
vi.mock("@/lib/sound", () => ({ playCue: vi.fn() }));
// A fake avatar, without 3D.
vi.mock("../avatar/sign-clip", () => ({
    SignClip: ({ label, model, clip }: Record<"label" | "model" | "clip", string>) => (
        <div role="img" aria-label={label} data-model={model} data-clip={clip} />
    ),
}));

const UNITS = practiceUnits(contentSchema.parse(course));
const HELLO = UNITS[0].signs[0];

beforeEach(() => localStorage.clear());
afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

const actions = { turnOn: vi.fn(), record: vi.fn(), again: vi.fn(), retryChecker: vi.fn() };

function show(
    state: PracticeState,
    camera: CaptureState<HTMLCanvasElement> = { status: "ready", tooDark: false },
) {
    vi.mocked(usePractice).mockReturnValue({
        camera,
        state,
        practice: actions,
        videoRef: () => {},
    } as unknown as ReturnType<typeof usePractice>);
    return render(<SignPractice sign={HELLO} checkerReady />);
}

const CAMERA = { step: "camera", handsHidden: false } as const;
const DONE: CaptureState<HTMLCanvasElement> = { status: "done", picks: [], frameTimes: [] };
const result = (outcome: PracticeOutcome, earned: number): PracticeState => ({
    step: "result",
    result: { outcome, earned },
});

describe("the list of signs", () => {
    const picker = () =>
        render(
            <ProgressProvider>
                <SignPicker units={UNITS} checkerReady />
            </ProgressProvider>,
        );
    const list = () => screen.queryAllByRole("listitem").map((item) => item.textContent);

    it("always says that the video stays on the device", () => {
        picker();
        const text = "Sanket checks your sign on this device. Your video is not sent anywhere";
        expect(screen.getByText(text, { exact: false })).toBeTruthy();
        fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
        expect(screen.getByText(text, { exact: false })).toBeTruthy();
    });

    it("has a link for each sign, with its last result", () => {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
                ...createInitialState(),
                practice: {
                    hello: { outcome: "looks_like", day: "2026-12-26" },
                    alright: { outcome: "not_sure", day: "2026-12-26" },
                },
            }),
        );
        picker();
        expect(list()).toHaveLength(33);
        const hello = screen.getByRole("link", { name: /^Hello/ });
        expect(hello.getAttribute("href")).toBe("/practice/hello");
        expect(hello.textContent).toContain("Last time: looks like");
        expect(screen.getByRole("link", { name: /^Alright/ }).textContent).toContain("not sure");
        expect(screen.getByRole("link", { name: /^Red/ }).textContent).toContain(
            "Not practised yet",
        );
    });

    it("searches, suggests a sign, and shows all signs again", () => {
        picker();
        fireEvent.change(screen.getByRole("searchbox", { name: "Search signs" }), {
            target: { value: "thnk" },
        });
        expect(list()).toEqual([]);
        expect(screen.getByRole("heading", { name: "No signs match “thnk”" })).toBeTruthy();
        expect(screen.getByRole("link", { name: "Thank you" })).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Show all 33 signs" }));
        expect(list()).toHaveLength(33);
    });

    it("shows only the signs from the learner's lessons", () => {
        const known = { firstSeen: "2026-12-26", lastSeen: "2026-12-26", correct: 1, box: 1 };
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
                ...createInitialState(),
                signs: { hello: known, red: { ...known, correct: 0 } },
            }),
        );
        picker();
        fireEvent.click(screen.getByRole("button", { name: "From my lessons" }));
        expect(list()).toHaveLength(1);
        expect(list()[0]).toContain("Hello");
    });

    it("opens with only the signs of a lesson, and can show all signs again", async () => {
        address = "lesson=greetings-1";
        try {
            render(<ProgressProvider>{await Practice()}</ProgressProvider>);
        } finally {
            address = "";
        }
        const toggle = screen.getByRole("button", { name: "Greetings 1" });
        expect(toggle.getAttribute("aria-pressed")).toBe("true");
        const some = list().length;
        expect(some).toBeGreaterThan(0);
        expect(some).toBeLessThanOrEqual(6);
        fireEvent.click(toggle);
        expect(list()).toHaveLength(33);
    });

    it("ignores a lesson that does not exist", async () => {
        address = "lesson=nothing";
        try {
            render(<ProgressProvider>{await Practice()}</ProgressProvider>);
        } finally {
            address = "";
        }
        expect(list()).toHaveLength(33);
    });

    it("says that the camera check is not ready when the site has no checker files", async () => {
        render(<ProgressProvider>{await Practice()}</ProgressProvider>);
        expect(screen.getByText("The camera check is not ready yet.")).toBeTruthy();
    });
});

describe("one sign", () => {
    it("does not ask for the camera when the site has no checker files", () => {
        render(<SignPractice sign={HELLO} checkerReady={false} />);
        expect(
            screen.getByRole("heading", { name: "The camera check is not ready yet" }),
        ).toBeTruthy();
        expect(usePractice).not.toHaveBeenCalled();
        expect(screen.queryByRole("button")).toBeNull();
    });

    it.each<[string, PracticeState, CaptureState<HTMLCanvasElement> | undefined, string[]]>([
        [
            "asking",
            CAMERA,
            { status: "asking" },
            ["Sanket needs your camera", "about 24 MB", "Turn on camera"],
        ],
        [
            "loading",
            { step: "loading", percent: 64 },
            undefined,
            ["Getting Sanket ready… 64%", "This happens only the first time.", "Getting ready…"],
        ],
        ["checking", { step: "checking" }, DONE, ["Checking your sign…", "Checking…"]],
        [
            "checker failed",
            { step: "checker-failed" },
            { status: "asking" },
            ["The sign checker did not start", "Your progress is safe.", "Learn instead"],
        ],
        [
            "hands hidden",
            { step: "camera", handsHidden: true },
            undefined,
            ["We can’t see both hands", "Step back a little", "Record 3 seconds"],
        ],
        [
            "looks like",
            result("looks_like", 5),
            DONE,
            ["Looks like “Hello”", "+5 XP", "Sanket can be wrong.", "Try again", "Next sign"],
        ],
        [
            "does not look like",
            result("does_not_look_like", 1),
            DONE,
            ["Does not look like “Hello” yet", "+1 XP for practising", "It is not a test."],
        ],
        [
            "not sure",
            result("not_sure", 0),
            DONE,
            ["I’m not sure", "You have the most XP for this sign today.", "a fluent signer"],
        ],
    ])("%s: shows its words and has no accessibility errors", async (_, state, camera, texts) => {
        const { container } = show(state, camera);
        for (const text of texts) expect(container.textContent).toContain(text);
        expect(container.textContent).not.toMatch(/translat/i);
        expect(
            (await axe(container, { rules: { region: { enabled: false } } })).violations,
        ).toEqual([]);
    });

    it("lets the learner record while a hand is hidden, but not while the checker loads", () => {
        show({ step: "camera", handsHidden: true });
        fireEvent.click(screen.getByRole("button", { name: "Record 3 seconds" }));
        expect(actions.record).toHaveBeenCalledOnce();
        cleanup();
        show({ step: "loading", percent: 10 });
        expect(screen.getByRole("button", { name: "Getting ready…" })).toHaveProperty(
            "disabled",
            true,
        );
    });

    it("tells a screen reader that it is loading or checking, without the percent", () => {
        const { rerender } = show(CAMERA);
        const spoken = screen.getByTestId("spoken");
        expect(spoken.getAttribute("role")).toBe("status");
        expect(spoken.textContent).toBe("");
        for (const [state, words] of [
            [{ step: "loading", percent: 64 }, "Getting Sanket ready…"],
            [{ step: "checking" }, "Checking your sign…"],
        ] as const) {
            vi.mocked(usePractice).mockReturnValue({
                camera: { status: "ready", tooDark: false },
                state,
                practice: actions,
                videoRef: () => {},
            } as unknown as ReturnType<typeof usePractice>);
            rerender(<SignPractice sign={HELLO} checkerReady />);
            // The same element: only its words change.
            expect(screen.getByTestId("spoken")).toBe(spoken);
            expect(spoken.textContent).toBe(words);
        }
    });

    it("moves the focus to the result, and keeps it near when the button goes away", () => {
        show(result("looks_like", 5), DONE);
        expect(document.activeElement?.textContent).toBe("Looks like “Hello”");
        fireEvent.click(screen.getByRole("button", { name: "Try again" }));
        expect(actions.again).toHaveBeenCalledOnce();
        expect(within(document.activeElement as HTMLElement).getByText("Try again")).toBeTruthy();
    });

    it("does not speak of an avatar while the sign has no clip", () => {
        for (const outcome of ["looks_like", "does_not_look_like"] as const) {
            show(result(outcome, 1), DONE);
            const you = screen.getByRole("region", { name: "You" });
            expect(you.textContent).not.toMatch(/avatar/i);
            cleanup();
        }
    });

    it.each<[string, PracticeState, CaptureState<HTMLCanvasElement>, string]>([
        ["the countdown", CAMERA, { status: "countdown", step: "3" }, "countdown"],
        ["the recording", CAMERA, { status: "recording", secondsLeft: 3 }, "record-start"],
        ["the check", { step: "checking" }, DONE, "record-stop"],
        ["a right sign", result("looks_like", 5), DONE, "right"],
        ["a wrong sign", result("does_not_look_like", 1), DONE, "not-this-time"],
        ["not sure", result("not_sure", 1), DONE, "not-sure"],
    ])("plays the sound of %s once", (_, state, camera, cue) => {
        show(state, camera).rerender(<SignPractice sign={HELLO} checkerReady />);
        expect(vi.mocked(playCue).mock.calls).toEqual([[cue]]);
    });

    it("shows the avatar when the sign has a clip, and the result speaks of it", () => {
        vi.mocked(usePractice).mockReturnValue({
            camera: DONE,
            state: result("does_not_look_like", 1),
            practice: actions,
            videoRef: () => {},
        } as unknown as ReturnType<typeof usePractice>);
        const avatar = { model: "/noor.glb", clip: "/hello.glb" };
        render(<SignPractice sign={HELLO} checkerReady avatar={avatar} />);
        const clip = screen.getByRole("img", { name: "The avatar signs “Hello”" });
        expect(clip.dataset).toMatchObject(avatar);
        expect(screen.queryByText(/is not ready yet/)).toBeNull();
        expect(screen.getByText(/Watch the avatar at half speed/)).toBeTruthy();
    });

    it("shows the avatar, then the camera button, then the steps", () => {
        vi.mocked(usePractice).mockReturnValue({
            camera: { status: "asking" },
            state: CAMERA,
            practice: actions,
            videoRef: () => {},
        } as unknown as ReturnType<typeof usePractice>);
        const sign = { ...HELLO, steps: ["Wave"] };
        const avatar = { model: "/noor.glb", clip: "/hello.glb" };
        render(<SignPractice sign={sign} checkerReady avatar={avatar} />);
        expect(screen.getAllByRole("region").map((part) => part.textContent)).toEqual([
            expect.stringContaining("Copy the avatar"),
            expect.stringMatching(/for 3 seconds\.Turn on camera.*about 24 MB/),
            expect.stringContaining("Wave"),
        ]);
    });
});
