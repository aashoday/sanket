// Runs the ONNX model off the main thread. Use it through `Classifier` in
// lib/classifier-client.ts, not directly.
import * as ort from "onnxruntime-web/wasm";

import { classify, createSession } from "@/lib/classifier";
import type { WorkerRequest, WorkerResponse } from "@/lib/classifier-client";

// The ONNX Runtime WebAssembly files are copied to public/ort (see web/README.md).
ort.env.wasm.wasmPaths = "/ort/";
// One thread: several threads need a cross-origin isolated page, which we do not have.
ort.env.wasm.numThreads = 1;

const scope = self as unknown as {
    onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
    postMessage(message: WorkerResponse, transfer?: Transferable[]): void;
};

let session: ort.InferenceSession | null = null;

async function handle(request: WorkerRequest): Promise<WorkerResponse> {
    if (request.type === "load") {
        const start = performance.now();
        // no-store: measure a real download, not the browser cache.
        const response = await fetch(request.url, { cache: "no-store" });
        if (!response.ok) throw new Error(`cannot download ${request.url} (${response.status})`);
        const bytes = new Uint8Array(await response.arrayBuffer());
        const downloaded = performance.now();
        await session?.release();
        session = await createSession(bytes);
        return {
            id: request.id,
            ok: true,
            type: "load",
            bytes: bytes.length,
            downloadMs: downloaded - start,
            loadMs: performance.now() - downloaded,
        };
    }
    if (!session) throw new Error("the model is not loaded");
    const start = performance.now();
    const result = await classify(session, request.landmarks, request.mask);
    return { id: request.id, ok: true, type: "classify", ...result, ms: performance.now() - start };
}

scope.onmessage = (event) => {
    handle(event.data).then(
        (response) => scope.postMessage(response),
        (error: unknown) =>
            scope.postMessage({
                id: event.data.id,
                ok: false,
                error: error instanceof Error ? error.message : String(error),
            }),
    );
};
