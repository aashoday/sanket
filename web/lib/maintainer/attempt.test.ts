import { expect, it } from "vitest";

import { attempt } from "@/lib/maintainer/attempt";

it("gives the result of the action, and false if it throws", async () => {
    expect(await attempt(async () => true)).toBe(true);
    expect(await attempt(async () => false)).toBe(false);
    expect(await attempt(() => Promise.reject(new Error("storage is full")))).toBe(false);
});
