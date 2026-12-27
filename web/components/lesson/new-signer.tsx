import { SIGNERS, type SignerId } from "@/lib/avatar/address";
import { AvatarPlayer } from "../avatar/avatar-player";

export type NewSignerProps = {
    signer: SignerId;
    /** The address of the avatar of this signer. */
    model: string;
    /** The address of the clip of "Hello", or null if it has none. */
    hello: string | null;
    /** False when there is no lesson left to sign. */
    hasNext: boolean;
};

/** After a lesson: the signer who joins, and who signs "Hello" to the learner. */
export function NewSigner({ signer, model, hello, hasNext }: NewSignerProps) {
    const { name, background } = SIGNERS[signer];
    return (
        <section
            aria-labelledby="new-signer"
            className="mt-8 grid items-center gap-5 rounded-2xl bg-stage p-4 sm:grid-cols-[14rem_1fr] sm:gap-8 sm:p-5 lg:mt-10"
        >
            {hello && (
                <div className="h-64">
                    <AvatarPlayer
                        label={`${name} signs “Hello”`}
                        model={model}
                        clip={hello}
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
            </div>
        </section>
    );
}
