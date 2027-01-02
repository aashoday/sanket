import { versioned } from "./practice/address.mjs";
import { existsSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import classes from "./classes.json";
import {
    CLASSES,
    classify,
    createSession,
    signName,
    toInputs,
    topPredictions,
    type Session,
} from "./classifier";

type GoldenVector = {
    label: string;
    frames: number;
    landmarks: number[][][];
    mask: number[][];
    scores: number[];
    top1: string;
};

// Made by scripts/export_onnx.py --golden from validation videos (docs/web/onnx.md).
const golden: { classes: string[]; vectors: GoldenVector[] } = JSON.parse(
    readFileSync(new URL("./fixtures/onnx-golden.json", import.meta.url), "utf-8"),
);

// The model file is not in git, so CI has none: see web/README.md.
const MODEL = new URL(
    `../public/${versioned("models/transformer-frame-step6-seed2.onnx")}`,
    import.meta.url,
);
const HAS_MODEL = existsSync(MODEL);

const TOLERANCE = 1e-4;

function emptyVideo(frames: number) {
    return {
        landmarks: Array.from({ length: frames }, () =>
            Array.from({ length: 75 }, () => [0, 0, 0]),
        ),
        mask: Array.from({ length: frames }, () => new Array<boolean>(75).fill(false)),
    };
}

describe("class names", () => {
    it("are the classes of the golden file, in the same order", () => {
        expect(classes).toEqual(golden.classes);
        expect(CLASSES).toHaveLength(262);
    });

    it("drop the INCLUDE number for display", () => {
        expect(signName("1. loud")).toBe("loud");
        expect(signName("12. Good Morning")).toBe("Good Morning");
        expect(signName("Hello")).toBe("Hello");
    });
});

describe("toInputs", () => {
    it("packs one video into the three model inputs", () => {
        const { landmarks, mask } = emptyVideo(2);
        landmarks[1][3] = [1, 2, 3];
        mask[1][3] = true;

        const inputs = toInputs(landmarks, mask);

        expect(inputs.landmarks.dims).toEqual([1, 2, 75, 3]);
        expect(inputs.landmarks.type).toBe("float32");
        expect(
            Array.from(inputs.landmarks.data as Float32Array).slice(75 * 3 + 9, 75 * 3 + 12),
        ).toEqual([1, 2, 3]);
        expect(inputs.mask.dims).toEqual([1, 2, 75]);
        expect(inputs.mask.type).toBe("bool");
        expect((inputs.mask.data as Uint8Array)[75 + 3]).toBe(1);
        expect((inputs.mask.data as Uint8Array)[3]).toBe(0);
        expect(inputs.lengths.type).toBe("int64");
        expect(Array.from(inputs.lengths.data as BigInt64Array)).toEqual([BigInt(2)]);
    });

    it("rejects an empty video and wrong shapes", () => {
        const { landmarks, mask } = emptyVideo(2);
        expect(() => toInputs([], [])).toThrow("at least one frame");
        expect(() => toInputs(landmarks, mask.slice(1))).toThrow("mask has 1 frames");
        expect(() => toInputs([landmarks[0].slice(1)], [mask[0]])).toThrow("must have 75");
        const short = emptyVideo(1);
        short.landmarks[0][0] = [1, 2];
        expect(() => toInputs(short.landmarks, short.mask)).toThrow("must be [x, y, z]");
    });
});

describe("topPredictions", () => {
    it("gives the best signs first with softmax probabilities", () => {
        const top = topPredictions([0, 2, 1], ["1. a", "2. b", "3. c"], 2);

        expect(top.map((p) => p.name)).toEqual(["b", "c"]);
        const total = Math.exp(0) + Math.exp(2) + Math.exp(1);
        expect(top[0].probability).toBeCloseTo(Math.exp(2) / total, 12);
        expect(top[0]).toMatchObject({ label: "2. b", score: 2 });
    });

    it("rejects a score count that does not match the classes", () => {
        expect(() => topPredictions([1, 2], ["a"])).toThrow("2 scores for 1 classes");
    });
});

describe("classify", () => {
    it("rejects a model output of the wrong size", async () => {
        const session: Session = {
            run: async () => ({ scores: { data: new Float32Array(3) } }) as never,
        };
        const { landmarks, mask } = emptyVideo(1);
        await expect(classify(session, landmarks, mask)).rejects.toThrow("262 float32 scores");
    });
});

describe.skipIf(!HAS_MODEL)(
    HAS_MODEL
        ? "ONNX model on the golden vectors"
        : `ONNX model on the golden vectors: SKIPPED, no model at ${MODEL.pathname} (see web/README.md)`,
    () => {
        it("gives the PyTorch scores within 1e-4 and the same top-1 sign", async () => {
            const session = await createSession(readFileSync(MODEL));
            try {
                for (const vector of golden.vectors) {
                    const mask = vector.mask.map((frame) => frame.map(Boolean));
                    const { scores, top5 } = await classify(session, vector.landmarks, mask);

                    const diff = Math.max(...vector.scores.map((s, i) => Math.abs(scores[i] - s)));
                    expect(diff, vector.label).toBeLessThanOrEqual(TOLERANCE);
                    expect(top5[0].label, vector.label).toBe(vector.top1);
                }
            } finally {
                await session.release();
            }
        }, 30_000);
    },
);
