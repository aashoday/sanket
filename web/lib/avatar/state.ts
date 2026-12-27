import type { AVATAR_VIEWS } from "@/lib/progress/badges";

/** The state of the avatar player. Pure functions, so the tests need no browser and no 3D. */

export type AvatarView = (typeof AVATAR_VIEWS)[number];

export type FailReason =
    /** The sign has no clip yet, or the site has no address for the avatar files. */
    | "no-clip"
    /** The browser cannot draw 3D. */
    | "no-webgl"
    /** A file did not arrive, or it is not a clip for this avatar. */
    | "load-failed";

export type PlayerState =
    /** `play` is what the learner chose while it loads. Without it, `loaded` decides. */
    | { status: "loading"; play?: boolean }
    | { status: "ready" | "playing" | "paused" | "ended" }
    | { status: "error"; reason: FailReason };

export type PlayerEvent =
    | { type: "load" }
    | { type: "loaded"; play: boolean }
    | { type: "play" | "pause" | "end" }
    | { type: "fail"; reason: FailReason };

export const LOADING: PlayerState = { status: "loading" };

export function nextState(state: PlayerState, event: PlayerEvent): PlayerState {
    switch (event.type) {
        case "load":
            return LOADING;
        case "fail":
            return { status: "error", reason: event.reason };
        case "loaded":
            return state.status === "loading"
                ? { status: (state.play ?? event.play) ? "playing" : "ready" }
                : state;
        case "play":
            if (state.status === "error") return state;
            return state.status === "loading"
                ? { status: "loading", play: true }
                : { status: "playing" };
        case "pause":
            if (state.status === "loading") return { status: "loading", play: false };
            return state.status === "playing" ? { status: "paused" } : state;
        case "end":
            return state.status === "playing" ? { status: "ended" } : state;
    }
}

/** The rest between two repeats, in seconds, so that the start of the sign is clear. */
export const REPEAT_GAP = 0.5;

/** Where the clip is after `delta` seconds. `plays` is how many times it came to its end. */
export function advance(
    time: number,
    delta: number,
    { duration, speed, loop }: { duration: number; speed: number; loop: boolean },
): { time: number; plays: number } {
    const next = time + delta * speed;
    const plays = time < duration && next >= duration ? 1 : 0;
    if (!loop) return { time: Math.min(next, duration), plays };
    return { time: next >= duration + REPEAT_GAP * speed ? 0 : next, plays };
}
