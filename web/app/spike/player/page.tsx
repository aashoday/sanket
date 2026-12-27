"use client";

import { useEffect, useRef, useState } from "react";

import { AvatarPlayer, type AvatarPlayerHandle } from "@/components/avatar/avatar-player";
import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";
import { SIGNERS, type SignerId } from "@/lib/avatar/address";
import { AVATAR_VIEWS } from "@/lib/progress/badges";

/** Test page of #215: the real player with the files in public/avatar/ (web/README.md). */

const CLIPS = ["hello", "how-are-you", "alright", "thank-you", "pleased", "no-such-file"];

/** Frames per second of the page, once a second. */
function useFps() {
    const [fps, setFps] = useState(0);
    useEffect(() => {
        let count = 0;
        let start = performance.now();
        let frame = requestAnimationFrame(function step(now) {
            count += 1;
            if (now - start >= 1000) {
                setFps(Math.round((count * 1000) / (now - start)));
                [count, start] = [0, now];
            }
            frame = requestAnimationFrame(step);
        });
        return () => cancelAnimationFrame(frame);
    }, []);
    return fps;
}

export default function PlayerSpike() {
    const player = useRef<AvatarPlayerHandle>(null);
    const [clip, setClip] = useState(CLIPS[0]);
    const [signer, setSigner] = useState<SignerId>("noor");
    const [view, setView] = useState(0);
    const [loop, setLoop] = useState(true);
    const [slow, setSlow] = useState(false);
    const [four, setFour] = useState(false);
    const [status, setStatus] = useState("");
    const [ends, setEnds] = useState(0);
    const fps = useFps();
    const field = "min-h-target rounded-lg border-2 border-input bg-card px-3";
    const shown = four ? CLIPS.slice(0, 4) : [clip];

    return (
        <main className="mx-auto grid w-full max-w-md gap-3 p-4">
            <h1 className="text-2xl font-bold">Avatar player</h1>
            <p>The signs are drafts. No signer has reviewed them.</p>
            <div className={four ? "grid grid-cols-2 gap-2" : "grid"}>
                {shown.map((name, i) => (
                    <div key={i} className={four ? "h-52" : "h-100"}>
                        <AvatarPlayer
                            ref={i === 0 ? player : undefined}
                            label={`The avatar signs ${name}`}
                            model={`/avatar/model/${signer}.glb`}
                            clip={`/avatar/clips/${name}.glb`}
                            background={SIGNERS[signer].background}
                            loop={loop}
                            speed={slow ? 0.5 : 1}
                            view={AVATAR_VIEWS[view]}
                            onStatus={i === 0 ? setStatus : undefined}
                            onEnd={i === 0 ? () => setEnds((n) => n + 1) : undefined}
                        />
                    </div>
                ))}
            </div>
            <div className="flex flex-wrap gap-2">
                <select
                    aria-label="Sign"
                    className={field}
                    value={clip}
                    onChange={(event) => setClip(event.target.value)}
                >
                    {CLIPS.map((name) => (
                        <option key={name}>{name}</option>
                    ))}
                </select>
                <select
                    aria-label="Signer"
                    className={field}
                    value={signer}
                    onChange={(event) => setSigner(event.target.value as SignerId)}
                >
                    {Object.entries(SIGNERS).map(([id, { name }]) => (
                        <option key={id} value={id}>
                            {name}
                        </option>
                    ))}
                </select>
                <Button onClick={() => player.current?.restart()}>Replay</Button>
                <Button variant="outline" onClick={() => player.current?.pause()}>
                    Pause
                </Button>
                <Toggle pressed={loop} onPressedChange={setLoop}>
                    Repeat
                </Toggle>
                <Toggle pressed={slow} onPressedChange={setSlow}>
                    0.5×
                </Toggle>
                <Toggle pressed={four} onPressedChange={setFour}>
                    4 at once
                </Toggle>
                <Button variant="outline" onClick={() => setView((n) => (n + 1) % 3)}>
                    View: {AVATAR_VIEWS[view]}
                </Button>
            </div>
            <p>
                {status}, {ends} full plays, {fps} frames per second
            </p>
        </main>
    );
}
