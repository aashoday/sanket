import { existsSync } from "node:fs";
import { join } from "node:path";
import type { NextConfig } from "next";

/**
 * MediaPipe, which finds the hands in Practice, sends usage and speed data to Google. This header
 * tells the browser to refuse every connection to another site, so nothing is sent. The camera
 * video never leaves the device in any case. Add a site here only if the browser must talk to it,
 * and then change the Privacy page too.
 */
const CONNECT_ONLY_HERE = "connect-src 'self'";
/** The maintainer area also signs in to Supabase. Learner pages do not. */
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const CONNECT_MAINTAINER = supabaseUrl
    ? `${CONNECT_ONLY_HERE} ${new URL(supabaseUrl).origin}`
    : CONNECT_ONLY_HERE;

/** The files that Practice loads (lib/practice/download.ts). They are not in git: see README.md. */
const CHECKER_FILES = [
    "models/pose_landmarker_lite.task",
    "models/hand_landmarker.task",
    "models/transformer-frame-step6-seed2.onnx",
    "wasm/vision_wasm_internal.js",
    "wasm/vision_wasm_internal.wasm",
    "ort/ort-wasm-simd-threaded.mjs",
    "ort/ort-wasm-simd-threaded.wasm",
];
const checkerReady = CHECKER_FILES.every((file) => existsSync(join(__dirname, "public", file)));

const nextConfig: NextConfig = {
    env: { CHECKER_READY: checkerReady ? "yes" : "no" },
    headers: async () => [
        {
            source: "/:path*",
            headers: [
                { key: "Permissions-Policy", value: "camera=(self)" },
                { key: "Content-Security-Policy", value: CONNECT_ONLY_HERE },
            ],
        },
        {
            source: "/maintainer/:path*",
            headers: [{ key: "Content-Security-Policy", value: CONNECT_MAINTAINER }],
        },
    ],
    agentRules: false,
    experimental: {
        agentUpgrade: false,
    },
    turbopack: {
        rules: {
            "*.css": {
                loaders: ["@tailwindcss/turbopack"],
                as: "*.css",
            },
        },
    },
};

export default nextConfig;
