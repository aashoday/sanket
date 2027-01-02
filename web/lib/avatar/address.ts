import { versioned } from "../practice/address.mjs";
import AVATARS from "./avatar-files.json";

/** The people who sign. Noor is the main signer. Every clip fits all of them. */
export const SIGNERS = {
    noor: { name: "Noor", version: 1, background: "#853329" },
    maya: { name: "Maya", version: 1, background: "#ab2d61" },
    dev: { name: "Dev", version: 1, background: "#ffdc82" },
    kiran: { name: "Kiran", version: 1, background: "#ffe3d3" },
    ayaan: { name: "Ayaan", version: 1, background: "#ddefff" },
} as const;

export type SignerId = keyof typeof SIGNERS;

/** The address of an avatar model. It changes when the file changes (avatar-files.json). */
export function modelUrl(
    signer: SignerId,
    url: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL,
): string | null {
    // Without Supabase there are no clips, so there is no avatar.
    if (!url) return null;
    return `/${versioned(`models/avatar/${signer}.glb`, AVATARS)}`;
}
