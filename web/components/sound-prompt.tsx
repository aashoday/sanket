"use client";

import { Volume2 } from "lucide-react";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { canVibrate, setSound, setVibration, soundChosen, subscribeSound } from "@/lib/sound";

/** An exercise and the camera need the whole screen, and the team does not need sound. */
const QUIET = /^\/(learn\/|practice\/|maintainer|settings)/;

/** Asks a new visitor once to turn on sound. It is in the page, so it covers nothing. */
export function SoundPrompt() {
    const pathname = usePathname();
    const chosen = useSyncExternalStore(subscribeSound, soundChosen, () => true);
    const vibrates = useSyncExternalStore(subscribeSound, canVibrate, () => false);
    if (chosen || QUIET.test(pathname)) return null;

    function choose(sound: boolean, vibration = false) {
        // The card goes away, so the keyboard focus needs a new place.
        document.getElementById("main")?.focus({ preventScroll: true });
        setSound(sound);
        // After the sound, because turning sound off also stops a vibration.
        if (vibration) setVibration(true);
    }

    return (
        <section
            aria-labelledby="sound-prompt"
            className="mx-auto w-full max-w-280 px-4 py-4 md:px-8"
        >
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border bg-card p-4">
                <Volume2 aria-hidden="true" className="size-6 shrink-0 text-primary" />
                <div className="min-w-0 flex-1 basis-48">
                    <h2 id="sound-prompt" className="font-extrabold">
                        Turn on sound?
                    </h2>
                    <p>
                        You hear a short note when you answer. You can learn everything without it.
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button onClick={() => choose(true)}>Turn on sound</Button>
                    {vibrates && (
                        <Button variant="outline" onClick={() => choose(false, true)}>
                            Vibration only
                        </Button>
                    )}
                    <Button variant="outline" onClick={() => choose(false)}>
                        Not now
                    </Button>
                </div>
            </div>
        </section>
    );
}
