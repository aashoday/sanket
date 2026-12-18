import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
    resolve: {
        alias: {
            "@": fileURLToPath(new URL(".", import.meta.url)),
            // The browser build of ONNX Runtime fetches its WebAssembly over HTTP. Tests run
            // in Node, so they use the Node build of the same package and version.
            "onnxruntime-web/wasm": "onnxruntime-web",
        },
    },
});
