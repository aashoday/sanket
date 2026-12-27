"use client";

import { Play, RotateCcw } from "lucide-react";
import {
    useEffect,
    useImperativeHandle,
    useReducer,
    useRef,
    useState,
    useSyncExternalStore,
} from "react";
import { cn } from "cn";
import { SIGNERS } from "@/lib/avatar/address";
import type { AvatarScene, SceneOptions } from "@/lib/avatar/scene";
import {
    advance,
    LOADING,
    nextState,
    type AvatarView,
    type FailReason,
    type PlayerState,
} from "@/lib/avatar/state";
import { reducedMotion } from "@/lib/motion";
import { Button } from "../ui/button";

/** What the buttons around the player can do (#221). */
export type AvatarPlayerHandle = {
    play(): void;
    pause(): void;
    /** Plays from the start. */
    restart(): void;
};

type Props = {
    /** What the picture shows, for screen readers. In an exercise, do not give the answer away. */
    label: string;
    /** The address of the avatar (`modelUrl`), or null if there is none. */
    model: string | null;
    /** The address of the clip (`clipUrl`), or null if the sign has no clip yet. */
    clip: string | null;
    background?: string;
    /** For a small picture: shows the avatar larger, without the hands at rest. */
    close?: boolean;
    loop?: boolean;
    /** 1 is the speed of the signer, 0.5 is half. */
    speed?: number;
    view?: AvatarView;
    /** Play when the clip is ready. A learner who chose reduced motion gets a Play button. */
    autoPlay?: boolean;
    /** The clip came to its end. With `loop`, this is once for each repeat. */
    onEnd?: () => void;
    /** With `loop`, the next play starts now, after the short rest. */
    onRepeat?: () => void;
    onStatus?: (status: PlayerState["status"]) => void;
    ref?: React.Ref<AvatarPlayerHandle>;
    className?: string;
    /** Tests pass their own. The default loads three.js. */
    open?: (options: SceneOptions) => Promise<AvatarScene>;
};

const openWithThree = async (options: SceneOptions) =>
    (await import("@/lib/avatar/scene")).openScene(options);

const PROBLEMS: Record<FailReason, string> = {
    "no-clip": "The animation of this sign is not ready yet.",
    "no-webgl": "This browser cannot show the 3D avatar. Try another browser or device.",
    "load-failed": "The avatar did not load. Check your connection and try again.",
};

function failReason(error: unknown): FailReason {
    const reason = error instanceof Error && "reason" in error ? error.reason : null;
    return reason === "no-webgl" ? "no-webgl" : "load-failed";
}

function watchTab(change: () => void) {
    document.addEventListener("visibilitychange", change);
    return () => document.removeEventListener("visibilitychange", change);
}

/** Plays the clip of one sign on the avatar. It fills the width and height of its parent. */
export function AvatarPlayer({
    label,
    model,
    clip,
    background = SIGNERS.noor.background,
    close = false,
    loop = false,
    speed = 1,
    view = "front",
    autoPlay = true,
    onEnd,
    onRepeat,
    onStatus,
    ref,
    className,
    open = openWithThree,
}: Props) {
    const box = useRef<HTMLDivElement>(null);
    const time = useRef(0);
    const [scene, setScene] = useState<AvatarScene | null>(null);
    const [state, send] = useReducer(nextState, LOADING);
    const [attempt, setAttempt] = useState(0);
    const hidden = useSyncExternalStore(
        watchTab,
        () => document.hidden,
        () => false,
    );
    const { status } = state;
    // Made once, in the first render. A new one in each render would hold the scene of that render,
    // and the next scene would hold it, so no closed player would ever leave the memory.
    const [onLost] = useState(() => () => send({ type: "fail", reason: "load-failed" }));

    // The newest values, for effects that must not start again when only these change.
    const latest = useRef({ autoPlay, onEnd, onRepeat, onStatus });
    useEffect(() => {
        latest.current = { autoPlay, onEnd, onRepeat, onStatus };
    });

    useEffect(() => {
        send({ type: "load" });
        if (!model || !clip) {
            send({ type: "fail", reason: "no-clip" });
            return;
        }
        const stop = new AbortController();
        let opened: AvatarScene | null = null;
        open({
            box: box.current!,
            model,
            clip,
            background,
            close,
            signal: stop.signal,
            onLost,
        })
            .then((next) => {
                if (stop.signal.aborted) return next.dispose();
                opened = next;
                time.current = 0;
                setScene(next);
                send({ type: "loaded", play: latest.current.autoPlay && !reducedMotion() });
            })
            .catch((error: unknown) => {
                if (stop.signal.aborted) return;
                console.error(error);
                send({ type: "fail", reason: failReason(error) });
            });
        return () => {
            stop.abort();
            opened?.dispose();
            setScene(null);
        };
    }, [model, clip, background, close, open, attempt, onLost]);

    useEffect(() => latest.current.onStatus?.(status), [status]);

    useEffect(() => {
        if (!scene) return;
        scene.setView(view);
        scene.show(time.current);
    }, [scene, view]);

    useEffect(() => {
        if (!scene || status !== "playing" || hidden) return;
        let last: number | null = null;
        let frame = requestAnimationFrame(function step(now) {
            // The first frame only starts the clock, so time in a hidden tab does not count.
            const moved = advance(time.current, last === null ? 0 : (now - last) / 1000, {
                duration: scene.duration,
                speed,
                loop,
            });
            last = now;
            const repeats = moved.time < time.current;
            time.current = moved.time;
            scene.show(moved.time);
            if (moved.plays > 0) latest.current.onEnd?.();
            if (repeats) latest.current.onRepeat?.();
            // `onEnd` can start the clip again. Then the time is not at the end any more.
            if (!loop && time.current >= scene.duration) send({ type: "end" });
            else frame = requestAnimationFrame(step);
        });
        return () => cancelAnimationFrame(frame);
    }, [scene, status, hidden, speed, loop]);

    const play = () => {
        if (scene && time.current >= scene.duration) time.current = 0;
        send({ type: "play" });
    };
    useImperativeHandle(ref, () => ({
        play,
        pause: () => send({ type: "pause" }),
        restart() {
            time.current = 0;
            send({ type: "play" });
        },
    }));

    return (
        <div
            className={cn("relative size-full overflow-hidden rounded-xl", className)}
            style={{ background: state.status === "error" ? undefined : background }}
        >
            <div
                ref={box}
                role="img"
                aria-label={label}
                tabIndex={-1}
                hidden={state.status === "error"}
                className="absolute inset-0"
            />
            {status === "loading" && (
                <p role="status" className="absolute inset-0 grid place-items-center p-4">
                    <span className="rounded-lg bg-card px-4 py-2 font-bold text-card-foreground">
                        Loading the avatar…
                    </span>
                </p>
            )}
            {(status === "ready" || status === "paused") && (
                <Button
                    size="lg"
                    // More than one small picture can be on the screen.
                    aria-label={close ? `Play: ${label}` : undefined}
                    className="absolute bottom-4 left-1/2 -translate-x-1/2"
                    onClick={() => {
                        play();
                        // The button goes away, so the keyboard needs a new place.
                        box.current?.focus();
                    }}
                >
                    <Play aria-hidden="true" />
                    Play
                </Button>
            )}
            {state.status === "error" && (
                <div
                    role="alert"
                    className="absolute inset-0 flex flex-col items-center justify-center gap-4 overflow-auto bg-stage p-4 text-center"
                >
                    <p className="max-w-[36ch]">{PROBLEMS[state.reason]}</p>
                    {state.reason === "load-failed" && (
                        <Button variant="outline" onClick={() => setAttempt((n) => n + 1)}>
                            <RotateCcw aria-hidden="true" />
                            Try again
                        </Button>
                    )}
                </div>
            )}
        </div>
    );
}
