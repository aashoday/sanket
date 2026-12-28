"use client";

import { useEffect, useState } from "react";

import { AvatarPlayer } from "@/components/avatar/avatar-player";
import { SignClip } from "@/components/avatar/sign-clip";
import { ProgressProvider, useProgress } from "@/components/progress-provider";
import { Toggle } from "@/components/ui/toggle";
import { SIGNERS, type SignerId } from "@/lib/avatar/address";

/** Test page of the avatar, with the files in public/avatar/ (web/README.md). */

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

function Counts({ slug }: { slug: string }) {
    const { ready, state } = useProgress();
    const { counters, badges } = state;
    if (!ready) return <p>Loading the counts…</p>;
    return (
        <p>
            Half speed: {counters.halfSpeedWatches[slug] ?? 0}. Views:{" "}
            {counters.viewsSeen[slug]?.join(", ") ?? "none"}. Badges:{" "}
            {Object.keys(badges).join(", ") || "none"}.
        </p>
    );
}

export default function PlayerSpike() {
    const [clip, setClip] = useState(CLIPS[0]);
    const [signer, setSigner] = useState<SignerId>("noor");
    const [four, setFour] = useState(false);
    const fps = useFps();
    const field = "min-h-target rounded-lg border-2 border-input bg-card px-3";
    const files = (name: string) => ({
        label: `The avatar signs ${name}`,
        model: `/avatar/model/${signer}.glb`,
        clip: `/avatar/clips/${name}.glb`,
        background: SIGNERS[signer].background,
    });

    return (
        <ProgressProvider>
            <main className="mx-auto grid w-full max-w-md gap-3 p-4">
                <h1 className="text-2xl font-bold">Avatar player</h1>
                <p>The signs are drafts. No signer has reviewed them.</p>
                {four ? (
                    <div className="grid grid-cols-2 gap-2">
                        {CLIPS.slice(0, 4).map((name) => (
                            <div key={name} className="h-52">
                                <AvatarPlayer {...files(name)} loop />
                            </div>
                        ))}
                    </div>
                ) : (
                    <SignClip slug={clip} {...files(clip)} />
                )}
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
                    <Toggle pressed={four} onPressedChange={setFour}>
                        4 at once
                    </Toggle>
                </div>
                <Counts slug={clip} />
                <p>{fps} frames per second</p>
            </main>
        </ProgressProvider>
    );
}
