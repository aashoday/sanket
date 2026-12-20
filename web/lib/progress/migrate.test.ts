import { describe, expect, it } from "vitest";

import { MIGRATIONS, migrate, type Migrations } from "@/lib/progress/migrate";
import { PROGRESS_VERSION, createInitialState } from "@/lib/progress/state";

describe("migrate", () => {
    it("has no steps yet, because version 1 is the first version", () => {
        expect(PROGRESS_VERSION).toBe(1);
        expect(Object.keys(MIGRATIONS)).toEqual([]);
    });

    it("returns data of the current version unchanged", () => {
        const state = createInitialState();
        expect(migrate(state)).toEqual({ ok: true, value: state });
    });

    it.each([null, 5, "text", [], {}, { version: "1" }, { version: 0 }, { version: 1.5 }])(
        "rejects %j",
        (raw) => {
            expect(migrate(raw).ok).toBe(false);
        },
    );

    it("rejects data from a newer version", () => {
        expect(migrate({ version: 2 })).toEqual({
            ok: false,
            error: expect.stringContaining("newer version"),
        });
    });

    it("runs each step in order and sets the version", () => {
        const steps: Migrations = {
            1: (data) => ({ ...data, addedInTwo: true }),
            2: (data) => ({ ...data, addedInThree: true }),
        };
        expect(migrate({ version: 1, xp: 0 }, steps, 3)).toEqual({
            ok: true,
            value: { version: 3, xp: 0, addedInTwo: true, addedInThree: true },
        });
    });

    it("fails when a step is missing", () => {
        expect(migrate({ version: 1 }, {}, 2)).toEqual({
            ok: false,
            error: expect.stringContaining("version 1"),
        });
    });

    it("does not change the input", () => {
        const input = { version: 1 };
        migrate(input, { 1: (data) => ({ ...data, extra: true }) }, 2);
        expect(input).toEqual({ version: 1 });
    });
});
