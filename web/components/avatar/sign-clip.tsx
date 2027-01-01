"use client";

import { Repeat, Rotate3d, RotateCcw } from "lucide-react";
import { useRef, useState } from "react";
import { cn } from "cn";
import type { AvatarView, PlayerState } from "@/lib/avatar/state";
import { changePlay, countPlay, type Play } from "@/lib/avatar/watch";
import { AVATAR_VIEWS } from "@/lib/progress/badges";
import { useProgress } from "../progress-provider";
import { Button } from "../ui/button";
import { Toggle } from "../ui/toggle";
import { AvatarPlayer, type AvatarPlayerHandle } from "./avatar-player";

const VIEW_NAMES: Record<AvatarView, string> = {
    front: "Front view",
    side: "Side view",
    signer: "Signer view",
};

type Props = Pick<
    React.ComponentProps<typeof AvatarPlayer>,
    "label" | "model" | "clip" | "background" | "autoPlay" | "open"
> & {
    /** The sign, for the counts of the badges. */
    slug: string;
    className?: string;
    /** The height of the picture. The default is a fixed height for a page that can scroll. */
    picture?: string;
    /** Each new status of the player, for example "error" when the clip did not load. */
    onStatus?: (status: PlayerState["status"]) => void;
};

/**
 * The avatar with its buttons: Replay, Repeat, 0.5× and the view. It does not show the word,
 * because in an exercise the word is the answer.
 */
export function SignClip({
    slug,
    className,
    picture = "h-[min(24rem,50dvh)] min-h-56",
    onStatus: report,
    ...clip
}: Props) {
    const player = useRef<AvatarPlayerHandle>(null);
    const [status, setStatus] = useState<PlayerState["status"]>("loading");
    const [loop, setLoop] = useState(false);
    const [slow, setSlow] = useState(false);
    const [view, setView] = useState<AvatarView>("front");
    const play = useRef<Play>({ slow, view });
    /** The clip has ended, and the next play has not started. A change now is part of the next one. */
    const resting = useRef(false);
    const { state, update } = useProgress();

    const restart = (now = { slow, view }) => {
        play.current = now;
        resting.current = false;
        player.current?.restart();
    };

    /** After the end, a new speed or view shows nothing until the clip plays again. */
    const change = (now: { slow: boolean; view: AvatarView }) => {
        setSlow(now.slow);
        setView(now.view);
        if (status === "ended") return restart(now);
        const during = (status === "playing" || status === "paused") && !resting.current;
        play.current = during ? changePlay(play.current, now) : now;
    };

    const onEnd = () => {
        const done = play.current;
        play.current = { slow, view };
        resting.current = true;
        // A repeat that adds nothing must not save the progress again.
        if (countPlay(state, slug, done) !== state) update((old) => countPlay(old, slug, done));
    };

    const onStatus = (next: PlayerState["status"]) => {
        setStatus(next);
        report?.(next);
        if (next !== "loading") return;
        play.current = { slow, view };
        resting.current = false;
    };

    const next = AVATAR_VIEWS[(AVATAR_VIEWS.indexOf(view) + 1) % AVATAR_VIEWS.length];
    return (
        <div className={cn("flex flex-col gap-2", className)}>
            <div className={cn("relative", picture)}>
                <AvatarPlayer
                    {...clip}
                    className="absolute inset-0"
                    ref={player}
                    loop={loop}
                    speed={slow ? 0.5 : 1}
                    view={view}
                    onEnd={onEnd}
                    onRepeat={() => (resting.current = false)}
                    onStatus={onStatus}
                />
            </div>
            {status !== "error" && (
                <div
                    role="group"
                    aria-label="Avatar controls"
                    className="flex flex-wrap justify-center gap-1.5"
                >
                    <Button
                        variant="outline"
                        size="icon"
                        className="rounded-full"
                        aria-label="Replay"
                        onClick={() => restart()}
                    >
                        <RotateCcw aria-hidden="true" />
                    </Button>
                    <Toggle
                        className="inline-flex items-center gap-1.5 px-2.5"
                        pressed={loop}
                        onPressedChange={(on) => {
                            setLoop(on);
                            if (on && status === "ended") restart();
                        }}
                    >
                        <Repeat aria-hidden="true" className="size-4.5 max-[389px]:hidden" />
                        Repeat
                    </Toggle>
                    <Toggle
                        className="px-2.5"
                        aria-label="0.5× speed"
                        pressed={slow}
                        onPressedChange={(on) => change({ slow: on, view })}
                    >
                        0.5×
                    </Toggle>
                    {/* As wide as the longest name, so that the buttons stay in their place. On a narrow
                        phone, the icons go away and all buttons still fit in one row. */}
                    <Button
                        variant="outline"
                        className="w-31 gap-1.5 rounded-full px-2 max-[389px]:w-25"
                        aria-label={`${VIEW_NAMES[view]}. Change to ${VIEW_NAMES[next].toLowerCase()}`}
                        onClick={() => change({ slow, view: next })}
                    >
                        <Rotate3d aria-hidden="true" className="size-4.5 max-[389px]:hidden" />
                        {VIEW_NAMES[view]}
                    </Button>
                </div>
            )}
        </div>
    );
}
