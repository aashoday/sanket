/** The people who sign. Noor is the main signer. Every clip fits all of them. */
export const SIGNERS = {
    noor: { name: "Noor", version: 1, background: "#853329" },
    maya: { name: "Maya", version: 1, background: "#ab2d61" },
    dev: { name: "Dev", version: 1, background: "#ffdc82" },
    kiran: { name: "Kiran", version: 1, background: "#ffe3d3" },
    ayaan: { name: "Ayaan", version: 1, background: "#ddefff" },
} as const;

export type SignerId = keyof typeof SIGNERS;

/**
 * The address of an avatar model (docs/web/supabase.md, section 7). Raise the version in
 * `SIGNERS` when the file changes: the `?v=` makes the new one fresh in every cache. It is null
 * if Supabase is not set up. For the address of a clip, use `clipUrl` in lib/content/client.ts.
 */
export function modelUrl(
    signer: SignerId,
    url: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL,
): string | null {
    if (!url) return null;
    const { version } = SIGNERS[signer];
    return `${url.replace(/\/+$/, "")}/storage/v1/object/public/avatar/model/${signer}.glb?v=${version}`;
}
