import * as ort from "onnxruntime-web/wasm";

import classes from "@/lib/classes.json";
import { NUM_LANDMARKS } from "@/lib/landmarks";

/** The 262 signs, in the order of the model's scores (the `classes` of the golden file). */
export const CLASSES: readonly string[] = classes;

/** Model output name, as in docs/web/onnx.md. */
const OUTPUT = "scores";

export type Prediction = {
    /** The class label, e.g. "1. loud". */
    label: string;
    /** The sign without the INCLUDE number, e.g. "loud". */
    name: string;
    /** The raw score (logit). */
    score: number;
    /** Softmax over all 262 scores. */
    probability: number;
};

export type Classification = {
    scores: Float32Array;
    top5: Prediction[];
};

/** The part of an ONNX Runtime session that `classify` uses. */
export type Session = Pick<ort.InferenceSession, "run">;

/** "12. Good Morning" -> "Good Morning". */
export function signName(label: string): string {
    return label.replace(/^\d+\.\s*/, "");
}

/**
 * Pack one video into the model inputs: `landmarks` (1, T, 75, 3) float32,
 * `mask` (1, T, 75) bool and `lengths` (1,) int64.
 *
 * `landmarks` must already be normalised (see `normalize` in lib/normalize.ts).
 */
export function toInputs(landmarks: number[][][], mask: boolean[][]): Record<string, ort.Tensor> {
    const frames = landmarks.length;
    if (frames === 0) throw new Error("at least one frame is needed");
    if (mask.length !== frames) {
        throw new Error(`mask has ${mask.length} frames, landmarks have ${frames}`);
    }
    const points = new Float32Array(frames * NUM_LANDMARKS * 3);
    const found = new Uint8Array(frames * NUM_LANDMARKS);
    for (let f = 0; f < frames; f++) {
        if (landmarks[f].length !== NUM_LANDMARKS || mask[f].length !== NUM_LANDMARKS) {
            throw new Error(`frame ${f} must have ${NUM_LANDMARKS} points and mask values`);
        }
        for (let p = 0; p < NUM_LANDMARKS; p++) {
            const point = landmarks[f][p];
            if (point.length !== 3) throw new Error(`frame ${f}, point ${p} must be [x, y, z]`);
            const at = f * NUM_LANDMARKS + p;
            points.set(point, at * 3);
            found[at] = mask[f][p] ? 1 : 0;
        }
    }
    return {
        landmarks: new ort.Tensor("float32", points, [1, frames, NUM_LANDMARKS, 3]),
        mask: new ort.Tensor("bool", found, [1, frames, NUM_LANDMARKS]),
        lengths: new ort.Tensor("int64", BigInt64Array.from([BigInt(frames)]), [1]),
    };
}

/** The `count` best signs, highest score first, with softmax probabilities. */
export function topPredictions(
    scores: ArrayLike<number>,
    labels: readonly string[] = CLASSES,
    count = 5,
): Prediction[] {
    if (scores.length !== labels.length) {
        throw new Error(`${scores.length} scores for ${labels.length} classes`);
    }
    const values = Array.from(scores);
    const max = Math.max(...values);
    const exps = values.map((score) => Math.exp(score - max));
    const total = exps.reduce((sum, value) => sum + value, 0);
    return values
        .map((score, i) => ({ i, score }))
        .sort((a, b) => b.score - a.score)
        .slice(0, count)
        .map(({ i, score }) => ({
            label: labels[i],
            name: signName(labels[i]),
            score,
            probability: exps[i] / total,
        }));
}

/** Load the model. In the browser this runs inside the worker. */
export function createSession(model: Uint8Array): Promise<ort.InferenceSession> {
    return ort.InferenceSession.create(model, { executionProviders: ["wasm"] });
}

/** Score one normalised video and return all scores and the top 5 signs. */
export async function classify(
    session: Session,
    landmarks: number[][][],
    mask: boolean[][],
): Promise<Classification> {
    const outputs = await session.run(toInputs(landmarks, mask));
    const scores = outputs[OUTPUT].data;
    if (!(scores instanceof Float32Array) || scores.length !== CLASSES.length) {
        throw new Error(`the model must return ${CLASSES.length} float32 scores`);
    }
    return { scores, top5: topPredictions(scores) };
}
