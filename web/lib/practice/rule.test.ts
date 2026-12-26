import { describe, expect, it } from "vitest";

import classes from "@/lib/classes.json";
import golden from "@/lib/fixtures/practice-rule-golden.json";

import { decide, MIN_MARGIN } from "./rule";

describe("the rule of Practice", () => {
    it("has the threshold of the Python rule", () => {
        expect(golden.rule).toEqual({ family: "margin", threshold: MIN_MARGIN });
    });

    it.each(golden.cases)("gives the same result as Python: $video, $expected", (item) => {
        expect(item.scores).toHaveLength(classes.length);
        expect(decide(item.scores, item.chosen)).toBe(item.expected);
    });

    it("is not sure when two signs are equal at the top", () => {
        expect(decide([9, 9, 0], 0)).toBe("not_sure");
    });

    it("does not overflow with large scores", () => {
        expect(decide([2000, 0], 0)).toBe("looks_like");
        expect(decide([2000, 0], 1)).toBe("does_not_look_like");
    });

    it.each([
        [[1], 0],
        [[1, 2], 2],
        [[1, 2], -1],
        [[1, 2], 0.5],
        [[1, NaN], 0],
    ])("refuses %j with the chosen sign %s", (scores, chosen) => {
        expect(() => decide(scores, chosen)).toThrow(RangeError);
    });
});
