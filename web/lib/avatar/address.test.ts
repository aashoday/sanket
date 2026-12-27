import { expect, it } from "vitest";

import { modelUrl, SIGNERS, type SignerId } from "./address";

const FILES = "https://example.supabase.co/storage/v1/object/public/avatar";

it.each(Object.keys(SIGNERS) as SignerId[])("gives the public address of %s", (signer) => {
    const { version } = SIGNERS[signer];
    const address = `${FILES}/model/${signer}.glb?v=${version}`;
    expect(modelUrl(signer, "https://example.supabase.co")).toBe(address);
    expect(modelUrl(signer, "https://example.supabase.co/")).toBe(address);
});

it("is null when Supabase is not set up", () => {
    expect(modelUrl("noor", "")).toBeNull();
});
