// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";

/** Counts the tones that start. Every other call and value of the audio API is accepted. */
let tones = 0;
const node = (): unknown =>
    new Proxy(() => {}, {
        get: (_, key) => {
            if (key === "createOscillator") tones += 1;
            if (key === "createBuffer") return () => ({ getChannelData: () => [] });
            if (key === "sampleRate") return 100;
            if (key === "currentTime") return 0;
            if (key === "state") return "running";
            return node();
        },
        set: () => true,
        apply: () => node(),
    });

const vibrate = vi.fn();
let sound: typeof import("./sound");

beforeEach(async () => {
    tones = 0;
    vibrate.mockClear();
    const saved = new Map<string, string>();
    vi.stubGlobal("localStorage", {
        getItem: (key: string) => saved.get(key) ?? null,
        setItem: (key: string, value: string) => void saved.set(key, value),
    });
    vi.stubGlobal(
        "AudioContext",
        class {
            constructor() {
                return node() as object;
            }
        },
    );
    Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true });
    vi.resetModules();
    sound = await import("./sound");
});

afterEach(() => vi.unstubAllGlobals());

const settle = () => new Promise((resolve) => setTimeout(resolve));

it("plays for a new visitor, and does not vibrate", async () => {
    sound.playCue("right", 5);
    await settle();
    expect(tones).toBeGreaterThan(0);
    expect(vibrate).not.toHaveBeenCalled();
});

it("stays silent for a learner who turned sound off before", async () => {
    localStorage.setItem("sanket-sound", "off");
    sound.playCue("right", 5);
    await settle();
    expect(sound.soundState()).toBe("off");
    expect(tones).toBe(0);
});

it("plays when sound is on, and vibration stays off", async () => {
    sound.setSound(true);
    await settle();
    const answer = tones;
    expect(answer).toBeGreaterThan(0);
    sound.playCue("not-this-time");
    await settle();
    expect(tones).toBeGreaterThan(answer);
    expect(vibrate).not.toHaveBeenCalled();
});

it("vibrates without sound when only vibration is on", async () => {
    sound.setSound(false);
    sound.setVibration(true);
    sound.playCue("record-start");
    await settle();
    expect(vibrate).toHaveBeenLastCalledWith([70]);
    expect(tones).toBe(0);
});

it("remembers the choice on the next visit", async () => {
    sound.setSound(false);
    sound.setVibration(true);
    vi.resetModules();
    const next = await import("./sound");
    expect(next.soundOn()).toBe(false);
    expect(next.vibrationOn()).toBe(true);
});

it("keeps the choice when the browser does not save it", () => {
    vi.stubGlobal("localStorage", {
        getItem: () => null,
        setItem: () => {
            throw new Error("blocked");
        },
    });
    sound.setSound(true);
    expect(sound.soundOn()).toBe(true);
    sound.setSound(false);
    expect(sound.soundOn()).toBe(false);
});

it("stops what still plays when another tab turns it off", async () => {
    sound.setSound(true);
    sound.setVibration(true);
    sound.playCue("lesson-complete");
    await settle();
    const unsubscribe = sound.subscribeSound(() => {});
    const fade = vi.spyOn(globalThis, "setTimeout");
    vibrate.mockClear();

    localStorage.setItem("sanket-vibration", "off");
    window.dispatchEvent(new StorageEvent("storage", { key: "sanket-vibration" }));
    expect(vibrate).toHaveBeenLastCalledWith(0);
    expect(fade).not.toHaveBeenCalled();

    localStorage.setItem("sanket-sound", "off");
    window.dispatchEvent(new StorageEvent("storage", { key: "sanket-sound" }));
    expect(fade).toHaveBeenCalledOnce();
    fade.mockRestore();
    unsubscribe();
});

it("skips feathers that come too close together", () => {
    sound.setVibration(true);
    vibrate.mockClear();
    const now = vi.spyOn(performance, "now");
    for (const time of [100, 120, 144, 150, 190]) {
        now.mockReturnValue(time);
        sound.playFeather(0);
    }
    expect(vibrate).toHaveBeenCalledTimes(2);
    now.mockRestore();
});

it.each(["right", "lesson-complete", "feather"] as const)("draws %s", async (cue) => {
    await sound.hearCue(cue, 4);
    expect(tones).toBeGreaterThan(0);
});
