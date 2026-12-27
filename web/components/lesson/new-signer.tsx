import { RotateCcw } from "lucide-react";
import { useRef, useState } from "react";
import { SIGNERS, type SignerId } from "@/lib/avatar/address";
import type { PlayerState } from "@/lib/avatar/state";
import { AvatarPlayer, type AvatarPlayerHandle } from "../avatar/avatar-player";
import { Button } from "../ui/button";
import { ReviewChip } from "../ui/review-chip";

/** The address of the clip of "Hello", and whether a fluent signer approved the sign. */
export type Hello = { clip: string; reviewed: boolean };

export type NewSignerProps = {
    signer: SignerId;
    /** The address of the avatar of this signer. */
    model: string;
    /** Null if "Hello" has no clip. */
    hello: Hello | null;
    /** False when there is no lesson left to sign. */
    hasNext: boolean;
};

/** After a lesson: the signer who joins, and who signs "Hello" to the learner. */
export function NewSigner({ signer, model, hello, hasNext }: NewSignerProps) {
    const { name, background } = SIGNERS[signer];
    const player = useRef<AvatarPlayerHandle>(null);
    const [status, setStatus] = useState<PlayerState["status"]>("loading");
    return (
        <section
            aria-labelledby="new-signer"
            className="mt-8 grid items-center gap-5 rounded-2xl bg-stage p-4 sm:grid-cols-[14rem_1fr] sm:gap-8 sm:p-5 lg:mt-10"
        >
            {hello && (
                <div className="h-64">
                    <AvatarPlayer
                        ref={player}
                        onStatus={setStatus}
                        label={`${name} signs “Hello”`}
                        model={model}
                        clip={hello.clip}
                        background={background}
                    />
                </div>
            )}
            <div>
                <h2 id="new-signer" className="text-3xl leading-tight font-extrabold">
                    {name} joins you
                </h2>
                <p className="mt-2 text-lg">
                    {hasNext ? `${name} signs your next lesson.` : `${name} signs with you now.`}
                </p>
                {hello && (
                    <p className="mt-3">
                        <ReviewChip reviewed={hello.reviewed} />
                    </p>
                )}
                {/* The greeting can end before the learner scrolls to it. */}
                {hello && status !== "error" && (
                    <Button
                        variant="outline"
                        className="mt-4"
                        onClick={() => player.current?.restart()}
                    >
                        <RotateCcw aria-hidden="true" />
                        Watch again
                    </Button>
                )}
            </div>
        </section>
    );
}
