// Only types from lib/classifier: ONNX Runtime is loaded in the worker, not in the page.
import type { Classification } from "@/lib/classifier";
import { versioned } from "./practice/address.mjs";

/** Where the page loads the model from. The file is not in git: see web/README.md. */
export const MODEL_URL = `/${versioned("models/transformer-frame-step6-seed2.onnx")}`;

export type LoadTiming = {
    /** Size of the model file. */
    bytes: number;
    /** Time to download the file. */
    downloadMs: number;
    /** Time for ONNX Runtime to create the session from the downloaded bytes. */
    loadMs: number;
};

export type Timed<T> = T & { ms: number };

export type WorkerRequest =
    | { id: number; type: "load"; url: string }
    | { id: number; type: "classify"; landmarks: number[][][]; mask: boolean[][] };

export type WorkerResponse =
    | ({ id: number; ok: true; type: "load" } & LoadTiming)
    | ({ id: number; ok: true; type: "classify" } & Timed<Classification>)
    | { id: number; ok: false; error: string };

/** A request without its id, for each kind of request. */
type Message = WorkerRequest extends infer R ? (R extends unknown ? Omit<R, "id"> : never) : never;

type Success = Extract<WorkerResponse, { ok: true }>;

type Pending = { resolve: (response: Success) => void; reject: (error: Error) => void };

/** The sign classifier, run in a Web Worker so the page stays responsive. */
export class Classifier {
    private nextId = 0;
    private readonly pending = new Map<number, Pending>();

    private constructor(private readonly worker: Worker) {
        worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
            const waiting = this.pending.get(event.data.id);
            if (!waiting) return;
            this.pending.delete(event.data.id);
            if (event.data.ok) waiting.resolve(event.data);
            else waiting.reject(new Error(event.data.error));
        };
        worker.onerror = (event) => this.failAll(new Error(event.message || "worker error"));
    }

    /** Start the worker and load the model. Gives the download and load times. */
    static async load(url = MODEL_URL): Promise<{ classifier: Classifier; timing: LoadTiming }> {
        const worker = new Worker(new URL("./classifier.worker.ts", import.meta.url), {
            type: "module",
        });
        const classifier = new Classifier(worker);
        try {
            const response = await classifier.request({ type: "load", url });
            if (response.type !== "load") throw new Error("unexpected worker response");
            const { bytes, downloadMs, loadMs } = response;
            return { classifier, timing: { bytes, downloadMs, loadMs } };
        } catch (error) {
            classifier.close();
            throw error;
        }
    }

    /**
     * Score one normalised video (see lib/normalize.ts). `ms` is the time of the
     * model run inside the worker.
     */
    async classify(landmarks: number[][][], mask: boolean[][]): Promise<Timed<Classification>> {
        const response = await this.request({ type: "classify", landmarks, mask });
        if (response.type !== "classify") throw new Error("unexpected worker response");
        const { scores, top5, ms } = response;
        return { scores, top5, ms };
    }

    /** Stop the worker. Calls still waiting fail. */
    close() {
        this.worker.terminate();
        this.failAll(new Error("the classifier was closed"));
    }

    private request(message: Message): Promise<Success> {
        const id = this.nextId++;
        return new Promise((resolve, reject) => {
            this.pending.set(id, { resolve, reject });
            this.worker.postMessage({ ...message, id });
        });
    }

    private failAll(error: Error) {
        for (const waiting of this.pending.values()) waiting.reject(error);
        this.pending.clear();
    }
}
