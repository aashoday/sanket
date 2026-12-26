"use client";

import { Button } from "@/components/ui/button";
import { CUES, hearCue, type Cue } from "@/lib/sound";

/** Every sound of the site, for a review. It plays also when sound is off. */
export function Cues() {
    return (
        <div className="flex flex-wrap gap-2">
            {(Object.keys(CUES) as Cue[]).map((cue) => (
                <Button
                    key={cue}
                    variant="outline"
                    onClick={() => void hearCue(cue, cue === "right" ? 5 : undefined)}
                >
                    {cue}
                </Button>
            ))}
        </div>
    );
}
