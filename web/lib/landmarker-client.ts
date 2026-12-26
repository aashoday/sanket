// Only types from lib/landmarks: MediaPipe is loaded in the worker, not in the page.
import type { FrameArrays } from "@/lib/landmarks";

export type Delegate = "CPU" | "GPU";
export type PoseModel = "lite" | "full";

export type WorkerRequest =
    | { id: number; type: "load"; delegate: Delegate; poseModel: PoseModel }
    | { id: number; type: "frame"; bitmap: ImageBitmap; timestampMs: number };

export type FrameResult = FrameArrays & {
    /** Time of Pose Landmarker on this frame, inside the worker. */
    poseMs: number;
    /** Time of Hand Landmarker on this frame, inside the worker. */
    handMs: number;
};

export type WorkerResponse =
    | { id: number; ok: true; type: "load"; loadMs: number }
    | ({ id: number; ok: true; type: "frame" } & FrameResult)
    | { id: number; ok: false; error: string };

/** A request without its id, for each kind of request. */
type Message = WorkerRequest extends infer R ? (R extends unknown ? Omit<R, "id"> : never) : never;

type Success = Extract<WorkerResponse, { ok: true }>;

type Pending = { resolve: (response: Success) => void; reject: (error: Error) => void };

/** Pose Landmarker + Hand Landmarker, run in a Web Worker so the page stays responsive. */
export class Landmarker {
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
        worker.onerror = (event) =>
            this.failAll(
                new Error(
                    `worker error: ${event.message || "no message"} at ${event.filename}:${event.lineno}`,
                ),
            );
        worker.onmessageerror = () =>
            this.failAll(new Error("worker message could not be decoded"));
    }

    /** Start the worker and load both models. Gives the load time in ms. */
    static async load(
        delegate: Delegate,
        poseModel: PoseModel,
    ): Promise<{ landmarker: Landmarker; loadMs: number }> {
        const worker = new Worker(new URL("./landmarker.worker.ts", import.meta.url), {
            type: "module",
        });
        const landmarker = new Landmarker(worker);
        try {
            const response = await landmarker.request({ type: "load", delegate, poseModel });
            if (response.type !== "load") throw new Error("unexpected worker response");
            return { landmarker, loadMs: response.loadMs };
        } catch (error) {
            landmarker.close();
            throw error;
        }
    }

    /**
     * Extract one frame. The bitmap is transferred to the worker, so the caller
     * cannot use it afterwards. `timestampMs` must increase from frame to frame.
     */
    async frame(bitmap: ImageBitmap, timestampMs: number): Promise<FrameResult> {
        const response = await this.request({ type: "frame", bitmap, timestampMs }, [bitmap]);
        if (response.type !== "frame") throw new Error("unexpected worker response");
        const { points, mask, poseMs, handMs } = response;
        return { points, mask, poseMs, handMs };
    }

    /** Stop the worker. Calls still waiting fail. */
    close() {
        this.worker.terminate();
        this.failAll(new Error("the landmarker was closed"));
    }

    private request(message: Message, transfer: Transferable[] = []): Promise<Success> {
        const id = this.nextId++;
        return new Promise((resolve, reject) => {
            this.pending.set(id, { resolve, reject });
            this.worker.postMessage({ ...message, id }, transfer);
        });
    }

    private failAll(error: Error) {
        for (const waiting of this.pending.values()) waiting.reject(error);
        this.pending.clear();
    }
}
