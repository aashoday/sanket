"use client";

import { Vibrate, Volume1, Volume2, VolumeX } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import {
    canVibrate,
    setSound,
    setVibration,
    soundState,
    subscribeSound,
    vibrationOn,
} from "@/lib/sound";

const off = () => false;

/** The same symbol and words for the state of sound, everywhere on the site. */
const SOUND = {
    off: { Icon: VolumeX, text: "Sound is off." },
    on: { Icon: Volume2, text: "Sound is on." },
    waiting: { Icon: Volume1, text: "Sound is on. It starts after your first tap." },
    failed: { Icon: VolumeX, text: "Sound is on, but it does not work on this device now." },
};

function useSound() {
    const state = useSyncExternalStore(subscribeSound, soundState, () => "off" as const);
    // Also after "failed": the button shows the choice, and the symbol shows that it does not play.
    const on = state !== "off";
    return { ...SOUND[state], on, toggle: () => setSound(!on) };
}

/** The speaker button in the header. */
export function SoundButton() {
    const { Icon, text, on, toggle } = useSound();
    return (
        <Button
            variant="ghost"
            size="icon"
            aria-label="Sound"
            aria-pressed={on}
            title={text}
            className={on ? "" : "text-muted-foreground"}
            onClick={toggle}
        >
            <Icon aria-hidden="true" />
        </Button>
    );
}

/** Sound and vibration are separate, because a Deaf learner can want only vibration. */
export function SoundSwitch() {
    const { Icon, on, toggle } = useSound();
    const vibration = useSyncExternalStore(subscribeSound, vibrationOn, off);
    const vibrates = useSyncExternalStore(subscribeSound, canVibrate, off);
    return (
        <div role="group" aria-label="Sound and vibration" className="flex gap-2">
            <Button variant={on ? "chosen" : "outline"} aria-pressed={on} onClick={toggle}>
                <Icon aria-hidden="true" />
                Sound
            </Button>
            {vibrates && (
                <Button
                    variant={vibration ? "chosen" : "outline"}
                    aria-pressed={vibration}
                    onClick={() => setVibration(!vibration)}
                >
                    <Vibrate aria-hidden="true" />
                    Vibration
                </Button>
            )}
        </div>
    );
}

/** Says in words if sound is on, and why it can be silent. */
export function SoundStatus() {
    return <p role="status">{useSound().text}</p>;
}
