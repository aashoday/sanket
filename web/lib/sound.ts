/**
 * All sound and vibration of the site. Both are off until the learner turns them on, and every cue
 * goes with something that the learner can see (see "Sound and vibration" in docs/web/design.md).
 * There are no sound files. The browser makes each note, in one five-note scale.
 */
import { reducedMotion } from "@/lib/motion";

const SCALE = [0, 2, 4, 7, 9];
const FIRST_NOTE = 261.63;

/** The frequency of a note. Note 0 is middle C, and 5 notes are one octave. */
function pitch(note: number): number {
    const step = ((note % 5) + 5) % 5;
    return FIRST_NOTE * 2 ** ((SCALE[step] + 12 * Math.floor(note / 5)) / 12);
}

type Draw = (context: BaseAudioContext, to: AudioNode, at: number, note?: number) => void;

/** One struck bowl of water: a clear tone, and two short high ones. */
function bowl(
    context: BaseAudioContext,
    to: AudioNode,
    at: number,
    note: number,
    volume: number,
    seconds: number,
) {
    for (const [ratio, part, life] of [
        [1, 1, 1],
        [2.76, 0.22, 0.4],
        [5.4, 0.08, 0.16],
    ]) {
        const tone = context.createOscillator();
        const gain = context.createGain();
        const end = at + seconds * life;
        tone.frequency.value = pitch(note) * ratio;
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(volume * part, at + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, end);
        tone.connect(gain).connect(to);
        tone.start(at);
        tone.stop(end + 0.02);
    }
}

/** A soft, dry knock on wood. */
function knock(
    context: BaseAudioContext,
    to: AudioNode,
    at: number,
    frequency: number,
    volume: number,
) {
    const tone = context.createOscillator();
    const gain = context.createGain();
    tone.type = "triangle";
    tone.frequency.setValueAtTime(frequency * 1.5, at);
    tone.frequency.exponentialRampToValueAtTime(frequency, at + 0.03);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.11);
    tone.connect(gain).connect(to);
    tone.start(at);
    tone.stop(at + 0.13);
}

/** A feather lights: a quiet tone climbs for 0.37 s, then the note of the feather. */
function light(context: BaseAudioContext, to: AudioNode, at: number, note: number) {
    const arrive = at + 0.37;
    const tone = context.createOscillator();
    const gain = context.createGain();
    tone.frequency.setValueAtTime(pitch(note - 5), at);
    tone.frequency.exponentialRampToValueAtTime(pitch(note), arrive);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.09, at + 0.333);
    gain.gain.linearRampToValueAtTime(0, arrive + 0.03);
    tone.connect(gain).connect(to);
    tone.start(at);
    tone.stop(arrive + 0.05);
    bowl(context, to, arrive, note, 0.26, 1.1);
    bowl(context, to, arrive + 0.08, note + 5, 0.09, 0.8);
}

/** `buzz` is the vibration in ms: on, off, on, and so on. */
export const CUES = {
    /** A right answer. With a note, the feather of the sign lights too. */
    right: {
        buzz: [30],
        draw: (c, to, at, note) => {
            bowl(c, to, at + 0.02, 2, 0.24, 0.5);
            bowl(c, to, at + 0.13, 3, 0.26, 0.6);
            if (note !== undefined) light(c, to, at + 0.26, note);
        },
    },
    /** "Not this time". Two soft notes that come to rest. */
    "not-this-time": {
        buzz: [20, 70, 20],
        draw: (c, to, at) => {
            bowl(c, to, at + 0.02, 1, 0.22, 0.5);
            bowl(c, to, at + 0.2, 0, 0.22, 0.8);
        },
    },
    /** The note is the number of the pair, so each pair is higher. */
    pair: {
        buzz: [20],
        draw: (c, to, at, note = 1) => bowl(c, to, at, 2 + note, 0.28, 0.7),
    },
    "not-a-pair": { buzz: [15], draw: (c, to, at) => knock(c, to, at, 300, 0.4) },
    countdown: { buzz: [15], draw: (c, to, at) => knock(c, to, at, 620, 0.36) },
    "record-start": { buzz: [70], draw: (c, to, at) => bowl(c, to, at, 5, 0.28, 0.6) },
    "record-stop": {
        buzz: [30, 50, 30],
        draw: (c, to, at) => {
            bowl(c, to, at, 5, 0.22, 0.35);
            bowl(c, to, at + 0.11, 3, 0.24, 0.6);
        },
    },
    "not-sure": {
        buzz: [40],
        draw: (c, to, at) => {
            bowl(c, to, at, 1, 0.22, 0.9);
            bowl(c, to, at + 0.02, 3, 0.16, 0.9);
        },
    },
    /** It follows the animation. With reduced motion there is none, so it is one chord. */
    "lesson-complete": {
        buzz: [30, 590, 30, 700, 60, 50, 90],
        draw: (c, to, at) => {
            if (reducedMotion()) {
                [0, 2, 3, 5].forEach((note, i) => bowl(c, to, at + i * 0.05, note, 0.2, 1.6));
                return;
            }
            for (let i = 0; i < 10; i++) {
                bowl(c, to, at + 0.05 + i * 0.065, i - 2, 0.05 + i * 0.006, 0.5);
            }
            light(c, to, at + 0.95, 5);
            light(c, to, at + 1.57, 7);
            [0, 3, 5, 7, 10].forEach((note, i) =>
                bowl(c, to, at + 2.35 + i * 0.07, note, 0.17, 1.8),
            );
            knock(c, to, at + 2.82, 240, 0.3);
        },
    },
    feather: { buzz: [10], draw: (c, to, at, note = 0) => bowl(c, to, at, note, 0.2, 0.7) },
} satisfies Record<string, { buzz: number[]; draw: Draw }>;

export type Cue = keyof typeof CUES;

/** A small echo, and a fixed limit so that nothing is loud. It goes to the speakers. */
function createRoom(context: BaseAudioContext): GainNode {
    const input = context.createGain();
    const echo = context.createConvolver();
    const wet = context.createGain();
    const limit = context.createWaveShaper();
    const length = Math.floor(context.sampleRate * 0.9);
    const buffer = context.createBuffer(2, length, context.sampleRate);
    for (const channel of [0, 1]) {
        const data = buffer.getChannelData(channel);
        for (let i = 0; i < length; i++) {
            data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
        }
    }
    echo.buffer = buffer;
    wet.gain.value = 0.16;
    // Quiet sounds stay as they are, and the output never passes half of full volume.
    limit.curve = Float32Array.from(
        { length: 2049 },
        (_, i) => 0.5 * Math.tanh((i / 1024 - 1) / 0.5),
    );
    input.connect(limit);
    input.connect(echo).connect(wet).connect(limit);
    limit.connect(context.destination);
    return input;
}

/** True when the last sound did not start, for example because the device has no sound. */
let failed = false;

function setFailed(now: boolean): void {
    if (failed === now) return;
    failed = now;
    window.dispatchEvent(new Event(EVENT));
}

let context: AudioContext | null = null;
let room: GainNode | null = null;

/** Plays a cue, also when sound is off. Use `playCue` for a cue of a screen. */
export async function hearCue(cue: Cue, note?: number): Promise<void> {
    // Before the first tap the browser keeps sound back, and would play it all at once later.
    if (navigator.userActivation?.hasBeenActive === false) return;
    try {
        if (!context) {
            context = new AudioContext();
            document.addEventListener("visibilitychange", () => {
                if (document.hidden) stopSound();
            });
        }
        room ??= createRoom(context);
        if (context.state !== "running") await context.resume();
        if (room) CUES[cue].draw(context, room, context.currentTime + 0.01, note);
        setFailed(false);
    } catch {
        // No sound on this device. The screen shows the same thing.
        setFailed(true);
    }
}

/** Stops everything that still sounds or vibrates. */
export function stopSound(): void {
    if (vibrationOn()) navigator.vibrate?.(0);
    if (!room || !context) return;
    const old = room;
    room = null;
    old.gain.setTargetAtTime(0, context.currentTime, 0.03);
    setTimeout(() => old.disconnect(), 250);
}

/** Plays a cue if the learner turned sound on, and its vibration if they turned vibration on. */
export function playCue(cue: Cue, note?: number): void {
    if (soundOn()) void hearCue(cue, note);
    if (vibrationOn()) navigator.vibrate?.(CUES[cue].buzz);
}

let lastFeather = -Infinity;

/** Plays the note of a feather. A fast move over the tail skips notes that are too close together. */
export function playFeather(note: number): void {
    const now = performance.now();
    if (now - lastFeather < 45) return;
    lastFeather = now;
    playCue("feather", note);
}

const SOUND_KEY = "sanket-sound";
const VIBRATION_KEY = "sanket-vibration";
const EVENT = "sanket-sound-change";
/** Also keeps the choice when the browser does not let us save it. */
const chosen = new Map<string, boolean>();

function read(key: string): boolean {
    const choice = chosen.get(key);
    if (choice !== undefined) return choice;
    try {
        return localStorage.getItem(key) === "on";
    } catch {
        return false;
    }
}

function write(key: string, on: boolean): void {
    chosen.set(key, on);
    try {
        localStorage.setItem(key, on ? "on" : "off");
    } catch {}
    window.dispatchEvent(new Event(EVENT));
}

export const soundOn = () => read(SOUND_KEY);
export const vibrationOn = () => read(VIBRATION_KEY);

/**
 * "waiting": the learner turned sound on, but after a reload the browser keeps it back until the
 * first tap or key. "failed": sound is on, but this device could not play it.
 */
export type SoundState = "off" | "on" | "waiting" | "failed";

export function soundState(): SoundState {
    if (!soundOn()) return "off";
    if (failed) return "failed";
    return navigator.userActivation?.hasBeenActive === false ? "waiting" : "on";
}

/** True when the learner has made a choice about sound or vibration, also "off". */
export function soundChosen(): boolean {
    return [SOUND_KEY, VIBRATION_KEY].some((key) => {
        if (chosen.has(key)) return true;
        try {
            return localStorage.getItem(key) !== null;
        } catch {
            return false;
        }
    });
}

/** A note answers the tap, so that the learner knows that the sound works. */
export function setSound(on: boolean): void {
    failed = false;
    write(SOUND_KEY, on);
    if (on) void hearCue("pair", 3);
    else stopSound();
}

export function setVibration(on: boolean): void {
    if (!on) navigator.vibrate?.(0);
    write(VIBRATION_KEY, on);
    if (on) navigator.vibrate?.(40);
}

/** Only phones and tablets vibrate, and not all of them. */
export function canVibrate(): boolean {
    return "vibrate" in navigator && window.matchMedia("(pointer: coarse)").matches;
}

export function subscribeSound(onChange: () => void): () => void {
    const fromOtherTab = (event: StorageEvent) => {
        if (event.key === null) chosen.clear();
        else chosen.delete(event.key);
        const changed = (key: string) => event.key === null || event.key === key;
        if (changed(SOUND_KEY) && !soundOn()) stopSound();
        if (changed(VIBRATION_KEY) && !vibrationOn()) navigator.vibrate?.(0);
        onChange();
    };
    window.addEventListener(EVENT, onChange);
    window.addEventListener("storage", fromOtherTab);
    // The first tap or key ends "waiting".
    window.addEventListener("pointerup", onChange);
    window.addEventListener("keydown", onChange);
    return () => {
        window.removeEventListener(EVENT, onChange);
        window.removeEventListener("storage", fromOtherTab);
        window.removeEventListener("pointerup", onChange);
        window.removeEventListener("keydown", onChange);
    };
}
