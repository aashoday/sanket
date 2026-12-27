import type { SupabaseClient } from "@supabase/supabase-js";
import { expect, it, vi } from "vitest";

import { contentChanged, MAX_CLIP_BYTES, uploadClip } from "@/lib/maintainer/edit";
import type { Sign } from "@/lib/maintainer/signs";

const sign = { slug: "hello", status: "draft", clip_version: 2, updated_at: "t" } as Sign;
const file = { size: 10 } as File;

function fake(rows: unknown[], updatedAt = "t") {
    const upload = vi.fn().mockResolvedValue({ error: null });
    const query = {
        update: vi.fn(() => query),
        eq: vi.fn(() => query),
        select: vi.fn().mockResolvedValue({ data: rows, error: null }),
    };
    const single = vi.fn().mockResolvedValue({ data: { updated_at: updatedAt }, error: null });
    const table = { ...query, select: () => ({ eq: () => ({ single }) }) };
    const client = { from: () => table, storage: { from: () => ({ upload }) } };
    return { client: client as unknown as SupabaseClient, upload, query };
}

it("uploads the clip and raises the version", async () => {
    const { client, upload, query } = fake([{ slug: "hello" }]);
    expect(await uploadClip(client, sign, file)).toBeNull();
    expect(upload.mock.calls[0][0]).toBe("clips/hello.glb");
    expect(query.update).toHaveBeenCalledWith({ clip_file: "hello.glb", clip_version: 3 });
});

it("refuses a locked or too large clip, and reports an unsaved row", async () => {
    const { client, upload } = fake([]);
    expect(await uploadClip(client, { ...sign, status: "approved" }, file)).toMatch(/draft/);
    const big = { size: MAX_CLIP_BYTES + 1 } as File;
    expect(await uploadClip(client, sign, big)).toMatch(/5 MB/);
    expect(upload).not.toHaveBeenCalled();
    expect(await uploadClip(client, sign, file)).toMatch(/Not saved/);
});

it("does not replace the file of a sign that changed", async () => {
    const { client, upload } = fake([], "newer");
    expect(await uploadClip(client, sign, file)).toMatch(/changed/);
    expect(upload).not.toHaveBeenCalled();
});

it("sees a change of the content, not of the clip", () => {
    expect(contentChanged(sign, { ...sign, clip_version: 3 })).toBe(false);
    expect(contentChanged(sign, { ...sign, word: "Hi" })).toBe(true);
});
