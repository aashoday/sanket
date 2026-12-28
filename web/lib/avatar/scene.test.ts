// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, expect, it, vi } from "vitest";

const renderer = vi.hoisted(() => vi.fn());
vi.mock("three", async (original) => ({
    ...(await original<typeof import("three")>()),
    WebGLRenderer: renderer,
}));

import { openScene } from "./scene";

afterEach(() => {
    vi.unstubAllGlobals();
    renderer.mockReset();
});

/** A small file with one animation. It is enough for a model and for a clip here. */
const file = readFileSync("lib/fixtures/face-stub.glb");

const options = (name: string, signal: AbortSignal) => ({
    box: document.createElement("div"),
    model: `/${name}.glb`,
    clip: `/${name}.glb`,
    background: "#ffffff",
    signal,
    onLost: () => {},
});

it("makes no 3D canvas for a player that closed while its files were on the way", async () => {
    let arrive = () => {};
    const arrived = new Promise<void>((resolve) => (arrive = resolve));
    vi.stubGlobal("fetch", () => arrived.then(() => new Response(file)));
    const stop = new AbortController();
    const scene = openScene(options("closed", stop.signal));
    stop.abort();
    arrive();
    await expect(scene).rejects.toThrow(/abort/i);
    expect(renderer).not.toHaveBeenCalled();
});

it("says that the browser cannot show 3D", async () => {
    renderer.mockImplementation(function () {
        throw new Error("no context");
    });
    vi.stubGlobal("fetch", async () => new Response(file));
    const scene = openScene(options("no-3d", new AbortController().signal));
    await expect(scene).rejects.toMatchObject({ reason: "no-webgl" });
});

it("asks again for a file that did not load", async () => {
    const fetch = vi.fn(async () => new Response(null, { status: 404 }));
    vi.stubGlobal("fetch", fetch);
    const open = () => openScene(options("missing", new AbortController().signal));
    await expect(open()).rejects.toThrow("404");
    const before = fetch.mock.calls.length;
    await expect(open()).rejects.toThrow("404");
    expect(fetch.mock.calls.length).toBeGreaterThan(before);
});
