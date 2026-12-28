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

/** The colour of the material "Skin" in each model, in linear light. */
const SKIN: Record<SignerId, [number, number, number]> = {
    noor: [0.761, 0.434, 0.27],
    maya: [0.905, 0.61, 0.468],
    dev: [0.212, 0.068, 0.025],
    kiran: [0.392, 0.138, 0.05],
    ayaan: [0.434, 0.178, 0.07],
};

it.each(Object.keys(SIGNERS) as SignerId[])("shows the hands of %s clearly", (signer) => {
    const luminance = ([r, g, b]: number[]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const { background } = SIGNERS[signer];
    const behind = luminance(
        [1, 3, 5].map((i) => linear(parseInt(background.slice(i, i + 2), 16) / 255)),
    );
    const skin = luminance(SKIN[signer]);
    // The drawing has two tones: full light, and a shadow of 190/255.
    for (const hand of [skin, (skin * 190) / 255]) {
        const [dark, light] = [behind, hand].sort((a, b) => a - b);
        expect((light + 0.05) / (dark + 0.05)).toBeGreaterThanOrEqual(3);
    }
});
