"use client";

import { AvatarPlayer } from "@/components/avatar/avatar-player";
import { modelUrl, SIGNERS } from "@/lib/avatar/address";
import { clipUrl } from "@/lib/content/client";
import type { Sign } from "@/lib/maintainer/signs";

export function SignAvatar({ sign }: { sign: Sign }) {
    return (
        <div className="h-80 rounded-2xl bg-stage p-3">
            <AvatarPlayer
                label={`Avatar signing ${sign.word}`}
                model={modelUrl("noor")}
                clip={sign.clip_version ? clipUrl(sign.slug, sign.clip_version) : null}
                background={SIGNERS.noor.background}
                autoPlay
                loop
            />
        </div>
    );
}
