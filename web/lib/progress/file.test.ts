import { describe, expect, it } from "vitest";

import { FILE_FORMAT, MAX_FILE_CHARS, parse, serialize } from "@/lib/progress/file";
import { createInitialState, type ProgressState } from "@/lib/progress/state";

function makeState(): ProgressState {
    return {
        version: 1,
        xp: 7,
        xpByDay: { "2026-12-19": 5, "2026-12-20": 2 },
        signs: { hello: { firstSeen: "2026-12-19", lastSeen: "2026-12-20", correct: 2, box: 2 } },
        lessons: { "greetings-1": "2026-12-19" },
        practice: { hello: { outcome: "looks_like", day: "2026-12-20" } },
        practiceToday: { day: "2026-12-20", counts: { hello: 2 } },
        badges: { "first-lesson": "2026-12-19" },
        counters: { halfSpeedWatches: { hello: 3 }, viewsSeen: { hello: ["front", "side"] } },
        settings: { dailyGoal: 20 },
    };
}

function wrap(state: unknown): string {
    return JSON.stringify({ format: FILE_FORMAT, state });
}

describe("serialize", () => {
    it("writes JSON with the format marker and the state", () => {
        const state = makeState();
        expect(JSON.parse(serialize(state))).toEqual({ format: FILE_FORMAT, state });
    });

    it("writes compact JSON, so a copy stays under the size limit of parse", () => {
        const viewsSeen = Object.fromEntries(
            Array.from({ length: 5000 }, (_, i) => [`sign-${i}`, ["front", "side"]]),
        );
        const state = { ...createInitialState(), counters: { halfSpeedWatches: {}, viewsSeen } };
        const text = serialize(state);
        expect(text).not.toContain("\n");
        expect(text.length).toBeLessThan(MAX_FILE_CHARS);
        expect(parse(text)).toEqual({ ok: true, value: state });
    });
});

describe("parse", () => {
    it("reads what serialize wrote", () => {
        for (const state of [createInitialState(), makeState()]) {
            expect(parse(serialize(state))).toEqual({ ok: true, value: state });
        }
    });

    it.each([
        ["empty text", ""],
        ["text that is not JSON", "{oops"],
        ["a JSON number", "5"],
        ["a JSON list", "[]"],
        ["JSON without the marker", JSON.stringify(makeState())],
        ["another format", JSON.stringify({ format: "other", state: makeState() })],
        ["JSON without a state", JSON.stringify({ format: FILE_FORMAT })],
    ])("rejects %s with a clear error", (_name, text) => {
        const result = parse(text);
        expect(result).toEqual({ ok: false, error: expect.stringMatching(/Sanket progress file/) });
    });

    it("rejects a file from a newer version", () => {
        const result = parse(wrap({ ...makeState(), version: 2 }));
        expect(result).toEqual({ ok: false, error: expect.stringContaining("newer version") });
    });

    it("rejects a damaged file and says where", () => {
        const result = parse(wrap({ ...makeState(), xp: 99 }));
        expect(result).toEqual({
            ok: false,
            error: expect.stringMatching(/^This progress file is damaged\..*xp/),
        });
    });

    it("rejects a file with a missing field", () => {
        const withoutSettings = Object.fromEntries(
            Object.entries(makeState()).filter(([key]) => key !== "settings"),
        );
        expect(parse(wrap(withoutSettings)).ok).toBe(false);
    });

    it("rejects a text that is too long", () => {
        const result = parse("x".repeat(MAX_FILE_CHARS + 1));
        expect(result).toEqual({ ok: false, error: expect.stringContaining("too big") });
    });

    it("gives no state when the file is bad", () => {
        expect(parse("{oops")).not.toHaveProperty("value");
    });
});
