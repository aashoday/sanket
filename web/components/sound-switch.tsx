"use client";

import { Volume1, Volume2, VolumeX } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Choice } from "@/components/ui/choice";
import {
    canVibrate,
    setSound,
    setVibration,
    soundState,
    subscribeSound,
    vibrationOn,
} from "@/lib/sound";

/** The same symbol and words for the state of sound, everywhere on the site. */
const SOUND = {
    off: { Icon: VolumeX, text: "Sound is off." },
    on: { Icon: Volume2, text: "Sound is on." },
    waiting: { Icon: Volume1, text: "Sound is on. It starts after your first tap." },
    failed: { Icon: VolumeX, text: "Sound is on, but it does not work on this device now." },
};

function useSound() {
    const state = useSyncExternalStore(subscribeSound, soundState, () => "waiting" as const);
    // Also after "failed": the button shows the choice, and the symbol shows that it does not play.
    const on = state !== "off";
    return { ...SOUND[state], state, on };
}

/** The speaker button in the header. */
export function SoundButton() {
    const { Icon, text, on } = useSound();
    return (
        <Button
            variant="ghost"
            size="icon"
            aria-label="Sound"
            aria-pressed={on}
            title={text}
            className={on ? "" : "text-muted-foreground"}
            onClick={() => setSound(!on)}
        >
            <Icon aria-hidden="true" />
        </Button>
    );
}

const ON_OFF = { on: "On", off: "Off" };

export function SoundSwitch() {
    const { on } = useSound();
    return (
        <Choice
            label="Sound"
            options={ON_OFF}
            value={on ? "on" : "off"}
            onChoose={(choice) => setSound(choice === "on")}
        />
    );
}

/** Separate from sound, because a Deaf learner can want only vibration. */
export function VibrationSwitch() {
    const on = useSyncExternalStore(subscribeSound, vibrationOn, () => false);
    return (
        <Choice
            label="Vibration"
            options={ON_OFF}
            value={on ? "on" : "off"}
            onChoose={(choice) => setVibration(choice === "on")}
        />
    );
}

/** Shows its content only on a device that can vibrate. */
export function IfVibrates({ children }: { children: React.ReactNode }) {
    return useSyncExternalStore(subscribeSound, canVibrate, () => false) ? children : null;
}

/** Says why sound is on but silent. Empty when there is nothing to explain. */
export function SoundStatus() {
    const { state, text } = useSound();
    return (
        <p role="status" className="empty:sr-only">
            {state === "waiting" || state === "failed" ? text : ""}
        </p>
    );
}
