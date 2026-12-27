"use client";

import { useRef } from "react";

import { AvatarPlayer, type AvatarPlayerHandle } from "@/components/avatar/avatar-player";
import { Button } from "@/components/ui/button";
import { modelUrl, SIGNERS } from "@/lib/avatar/address";
import { clipUrl } from "@/lib/content/client";
import type { Sign } from "@/lib/maintainer/signs";

/** Plays once, with no loop, so that nothing keeps moving beside the form. */
export function SignAvatar({ sign }: { sign: Sign }) {
    const player = useRef<AvatarPlayerHandle>(null);
    return (
        <div className="grid gap-2 rounded-2xl bg-stage p-3">
            <div className="h-80">
                <AvatarPlayer
                    ref={player}
                    label={`Avatar signing ${sign.word}`}
                    model={modelUrl("noor")}
                    clip={sign.clip_version ? clipUrl(sign.slug, sign.clip_version) : null}
                    background={SIGNERS.noor.background}
                    autoPlay
                />
            </div>
            {sign.clip_version && (
                <Button variant="outline" onClick={() => player.current?.restart()}>
                    Replay
                </Button>
            )}
        </div>
    );
}
