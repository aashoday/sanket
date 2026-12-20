import { describe, expect, it } from "vitest";

import { localDay } from "@/lib/progress/day";

describe("localDay", () => {
    it("gives the local day of a moment", () => {
        expect(localDay(new Date("2026-12-20T10:00:00Z"), "Asia/Kolkata")).toBe("2026-12-20");
    });

    it("changes the day at local midnight (Asia/Kolkata is UTC+5:30)", () => {
        expect(localDay(new Date("2026-12-20T18:29:59Z"), "Asia/Kolkata")).toBe("2026-12-20");
        expect(localDay(new Date("2026-12-20T18:30:00Z"), "Asia/Kolkata")).toBe("2026-12-21");
    });

    it("gives different days for the same moment in different time zones", () => {
        const moment = new Date("2026-12-20T23:30:00Z");
        expect(localDay(moment, "UTC")).toBe("2026-12-20");
        expect(localDay(moment, "Asia/Kolkata")).toBe("2026-12-21");
        expect(localDay(moment, "America/Los_Angeles")).toBe("2026-12-20");
    });

    it("keeps one day for the whole 25 hours when the clocks go back", () => {
        // On 2026-11-01 New York goes from UTC-4 to UTC-5 at 06:00 UTC.
        expect(localDay(new Date("2026-11-01T04:00:00Z"), "America/New_York")).toBe("2026-11-01");
        expect(localDay(new Date("2026-11-02T04:59:59Z"), "America/New_York")).toBe("2026-11-01");
        expect(localDay(new Date("2026-11-02T05:00:00Z"), "America/New_York")).toBe("2026-11-02");
    });

    it("knows the leap day", () => {
        expect(localDay(new Date("2028-02-29T12:00:00Z"), "Asia/Kolkata")).toBe("2028-02-29");
    });

    it("uses the time zone of the device when none is given", () => {
        expect(localDay(new Date())).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it("throws for a time zone that does not exist", () => {
        expect(() => localDay(new Date(), "Not/AZone")).toThrow(RangeError);
    });
});
