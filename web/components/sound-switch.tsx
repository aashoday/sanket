"use client";

import { Vibrate, Volume2, VolumeX } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import {
    canVibrate,
    setSound,
    setVibration,
    soundOn,
    subscribeSound,
    vibrationOn,
} from "@/lib/sound";

const off = () => false;

/** The speaker button in the header. */
export function SoundButton() {
    const on = useSyncExternalStore(subscribeSound, soundOn, off);
    const Icon = on ? Volume2 : VolumeX;
    return (
        <Button
            variant="ghost"
            size="icon"
            aria-label="Sound"
            aria-pressed={on}
            title={`Sound: ${on ? "on" : "off"}`}
            className={on ? "" : "text-muted-foreground"}
            onClick={() => setSound(!on)}
        >
            <Icon aria-hidden="true" />
        </Button>
    );
}

/** Sound and vibration are separate, because a Deaf learner can want only vibration. */
export function SoundSwitch() {
    const sound = useSyncExternalStore(subscribeSound, soundOn, off);
    const vibration = useSyncExternalStore(subscribeSound, vibrationOn, off);
    const vibrates = useSyncExternalStore(subscribeSound, canVibrate, off);
    const Icon = sound ? Volume2 : VolumeX;
    return (
        <div role="group" aria-label="Sound and vibration" className="flex gap-2">
            <Button
                variant={sound ? "default" : "outline"}
                aria-pressed={sound}
                onClick={() => setSound(!sound)}
            >
                <Icon aria-hidden="true" />
                Sound
            </Button>
            {vibrates && (
                <Button
                    variant={vibration ? "default" : "outline"}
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
