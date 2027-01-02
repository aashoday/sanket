import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
    resolve: {
        alias: {
            "@": fileURLToPath(new URL(".", import.meta.url)),
            // The browser build of ONNX Runtime fetches its WebAssembly over HTTP. Tests run
            // in Node, so they use the Node build of the same package and version.
            "onnxruntime-web/wasm": "onnxruntime-web",
            // Next.js makes the fonts when it builds the site. Tests need no fonts.
            "next/font/google": fileURLToPath(new URL("lib/fixtures/fonts.ts", import.meta.url)),
        },
    },
});
