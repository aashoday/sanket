// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { BUNDLED_COURSE } from "@/lib/content/client";
import { seededRandom } from "@/lib/lesson/random";
import { toLessonSign } from "@/lib/lesson/signs";
import { addDays, localDay } from "@/lib/progress/day";
import { planReview } from "@/lib/progress/review-session";
import { createInitialState, type ProgressState } from "@/lib/progress/state";
import { STORAGE_KEY } from "@/lib/progress/storage";
import { ProgressProvider } from "../progress-provider";
import { SignsToLookAtAgain } from "./review";

vi.mock("@/lib/sound", () => ({ playCue: vi.fn(), playFeather: vi.fn() }));
// A fake clip that needs no 3D. A test can give it a status, as the real player would.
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

const TODAY = localDay(new Date());
/** The bundled course has no clips yet. Here every sign has one, except these 5. */
const NO_CLIP = ["alright", "how-are-you", "good-morning", "good-afternoon", "good-evening"];
const SIGNS = BUNDLED_COURSE.signs.map(toLessonSign).map((sign) => ({
    ...sign,
    clip: NO_CLIP.includes(sign.slug) ? null : `/clips/${sign.slug}/1.glb`,
}));
const word = (slug: string) => SIGNS.find((sign) => sign.slug === slug)!.word;
let saved: Map<string, string>;

beforeEach(() => {
    saved = new Map();
    vi.stubGlobal("localStorage", {
        getItem: (key: string) => saved.get(key) ?? null,
        setItem: (key: string, value: string) => void saved.set(key, value),
        removeItem: (key: string) => void saved.delete(key),
    });
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
});
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

/** A sign seen `ago` days ago in box 1 (due after 1 day) or box 3 (due after 4 days). */
const seen = (ago: number, box = 1) => ({
    firstSeen: addDays(TODAY, -ago),
    lastSeen: addDays(TODAY, -ago),
    correct: 1,
    box,
});

function open(signs: ProgressState["signs"], seed = 1, model: string | null = "/noor.glb") {
    saved.set(STORAGE_KEY, JSON.stringify({ ...createInitialState(), signs }));
    return render(
        <main>
            <SignsToLookAtAgain signs={SIGNS} model={model} random={seededRandom(seed)} />
        </main>,
        { wrapper: ProgressProvider },
    );
}
const progress = (): ProgressState => JSON.parse(saved.get(STORAGE_KEY)!);
const button = (name: string) => screen.getByRole("button", { name });

it("says when nothing is due", async () => {
    const { container } = open({ hello: seen(1, 3) });
    expect(screen.getByRole("heading", { name: "Signs to look at again" })).toBeTruthy();
    expect(screen.getByText(/Nothing to look at again today/)).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect((await axe(container)).violations).toEqual([]);
});

it("lists the due signs, most overdue first", async () => {
    const { container } = open({ hello: seen(2), "thank-you": seen(5), pleased: seen(1, 3) });
    expect(
        screen.getByText(
            "2 signs are ready to look at again: “Thank you” and “Hello”. Each sign you review gives 1 XP.",
        ),
    ).toBeTruthy();
    expect(button("Review 2 signs")).toBeTruthy();
    expect((await axe(container)).violations).toEqual([]);
});

it("does not ask a due sign that has no animation yet", async () => {
    const { container } = open({ hello: seen(2), alright: seen(5) });
    expect(screen.getByText(/1 sign is ready to look at again: “Hello”\./)).toBeTruthy();
    expect(
        screen.getByText(
            "1 more is due, but the animation is not ready yet, so you cannot review it here. It stays on this list.",
        ),
    ).toBeTruthy();
    fireEvent.click(button("Review 1 sign"));
    expect(screen.getByRole("heading", { name: "Sign 1 of 1: which sign is this?" })).toBeTruthy();
    expect(screen.getByRole("img").dataset.clip).toContain("/hello/");
    expect((await axe(container)).violations).toEqual([]);
});

it("says when the due signs cannot be shown, and offers no review", () => {
    open({ alright: seen(5) });
    expect(
        screen.getByText(
            "1 sign is due, but the animation is not ready yet, so you cannot review it here. It stays on this list.",
        ),
    ).toBeTruthy();
    expect(screen.queryByText(/Nothing to look at again/)).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
});

it("asks nothing while there is no avatar model", () => {
    open({ hello: seen(2), "thank-you": seen(5) }, 1, null);
    expect(screen.getByText(/^2 signs are due, but the animation is not ready yet/)).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
});

it("names only the first 6, and reviews at most 5", () => {
    const slugs = SIGNS.filter(({ clip }) => clip)
        .slice(0, 8)
        .map(({ slug }) => slug);
    open(Object.fromEntries(slugs.map((slug, i) => [slug, seen(10 - i)])));
    expect(screen.getByText(/8 signs are ready to look at again: .* and 2 more\./)).toBeTruthy();
    fireEvent.click(button("Review 5 signs"));
    expect(screen.getByRole("heading", { name: /^Sign 1 of 5/ })).toBeTruthy();
});

it("runs a short review: +1 XP for each sign, and the review boxes move", async () => {
    const signs = { hello: seen(3), mother: seen(2) };
    const [first, second] = planReview(
        ["hello", "mother"],
        SIGNS.map(({ slug }) => slug),
        seededRandom(7),
    );
    const { container } = open(signs, 7);
    fireEvent.click(button("Review 2 signs"));

    // Right.
    const heading = screen.getByRole("heading", { name: "Sign 1 of 2: which sign is this?" });
    expect(document.activeElement).toBe(heading);
    expect(screen.getAllByRole("radio").map((radio) => radio.getAttribute("value"))).toEqual(
        first.options,
    );
    expect((await axe(container)).violations).toEqual([]);
    fireEvent.click(screen.getByRole("radio", { name: word(first.sign) }));
    fireEvent.click(button("Check"));
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Correct!" }));
    expect(screen.getByText(`This sign is “${word(first.sign)}”. You earned 1 XP.`)).toBeTruthy();
    expect(progress().xp).toBe(1);
    expect(progress().signs[first.sign]).toMatchObject({ box: 2, correct: 2, lastSeen: TODAY });
    fireEvent.click(button("Continue"));

    // Wrong.
    expect(screen.getByRole("heading", { name: "Sign 2 of 2: which sign is this?" })).toBeTruthy();
    // Only the new question is on the screen, and it can be answered.
    expect(screen.getAllByRole("radiogroup")).toHaveLength(1);
    expect(screen.getAllByRole("radio").map((radio) => radio.getAttribute("value"))).toEqual(
        second.options,
    );
    for (const radio of screen.getAllByRole("radio"))
        expect(radio).not.toHaveProperty("disabled", true);
    const wrong = second.options.find((slug) => slug !== second.sign)!;
    fireEvent.click(screen.getByRole("radio", { name: word(wrong) }));
    fireEvent.click(button("Check"));
    expect(screen.getByRole("heading", { name: "Not this time" })).toBeTruthy();
    expect(
        screen.getByText(
            `This sign is “${word(second.sign)}”. You chose “${word(wrong)}”. You earned 1 XP. It comes back tomorrow.`,
        ),
    ).toBeTruthy();
    expect(progress().xp).toBe(2);
    expect(progress().xpByDay[TODAY]).toBe(2);
    expect(progress().signs[second.sign]).toMatchObject({ box: 1, correct: 1, lastSeen: TODAY });
    fireEvent.click(button("Continue"));

    // Done. Both signs were seen today, so none is due now.
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Review done" }));
    expect(screen.getByText("You looked at 2 signs again and got 1 right. +2 XP.")).toBeTruthy();
    fireEvent.click(button("Done"));
    expect(screen.getByText(/Nothing to look at again today/)).toBeTruthy();
});

it("can stop, and saves each answer once, with 1 XP", () => {
    open({ hello: seen(3), mother: seen(2) }, 7);
    fireEvent.click(button("Review 2 signs"));
    const radio = screen.getAllByRole("radio")[0];
    fireEvent.click(radio);
    fireEvent.click(button("Check"));
    // The answer is given: there is no Check to press again, and the choices are locked.
    expect(screen.queryByRole("button", { name: "Check" })).toBeNull();
    fireEvent.click(radio);
    fireEvent.click(button("Stop the review"));
    expect(progress().xp).toBe(1);
    expect(progress().xpByDay[TODAY]).toBe(1);
    // The answered sign was seen today, so only the other one is still due.
    expect(screen.getByText(/1 sign is ready to look at again/)).toBeTruthy();
    fireEvent.click(button("Review 1 sign"));
    fireEvent.click(button("Stop the review"));
    expect(progress().xp).toBe(1);
});

it("skips a sign whose clip did not load: no XP, and it stays on the list", () => {
    open({ hello: seen(3), mother: seen(2) }, 7);
    fireEvent.click(button("Review 2 signs"));
    act(() => clipStatus.report?.("error"));
    expect(screen.queryByRole("button", { name: "Check" })).toBeNull();
    fireEvent.click(button("Skip this question"));
    expect(screen.getByRole("heading", { name: "Sign 2 of 2: which sign is this?" })).toBeTruthy();
    fireEvent.click(button("Stop the review"));
    expect(progress().xp).toBe(0);
    expect(screen.getByText(/2 signs are ready to look at again/)).toBeTruthy();
});

it("says at the end how many signs did not load", () => {
    open({ hello: seen(3) });
    fireEvent.click(button("Review 1 sign"));
    act(() => clipStatus.report?.("error"));
    fireEvent.click(button("Skip this question"));
    expect(
        screen.getByText(
            "You looked at 0 signs again and got 0 right. +0 XP. 1 sign did not load, so it stays on the list.",
        ),
    ).toBeTruthy();
});

it("leaves out the signs it cannot ask before it takes the first 5", () => {
    // The 7 most overdue signs cannot be asked: 2 left the course, and 5 have no clip.
    open({
        "gone-1": seen(30),
        "gone-2": seen(29),
        ...Object.fromEntries(NO_CLIP.map((slug, i) => [slug, seen(20 - i)])),
        hello: seen(2),
    });
    fireEvent.click(button("Review 1 sign"));
    expect(screen.getByRole("heading", { name: "Sign 1 of 1: which sign is this?" })).toBeTruthy();
    expect(screen.getByRole("img").dataset.clip).toContain("/hello/");
});

it("leaves out a due sign that is no longer in the course", () => {
    open({ "old-sign": seen(4), hello: seen(2) });
    expect(screen.getByText(/1 sign is ready to look at again: “Hello”\./)).toBeTruthy();
});
