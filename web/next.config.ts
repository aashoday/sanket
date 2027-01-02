import { existsSync } from "node:fs";
import { join } from "node:path";
import type { NextConfig } from "next";
import { versioned } from "./lib/practice/address.mjs";

import CHECKER_FILES from "./lib/practice/checker-files.json";
import { NOT_LISTED, securityHeaders } from "./lib/security-headers";

/** The files that Practice loads. They are not in git: scripts/checker-files.mjs gets them. */
const checkerReady = CHECKER_FILES.every(({ file }) =>
    existsSync(join(__dirname, "public", versioned(file))),
);

const nextConfig: NextConfig = {
    env: { CHECKER_READY: checkerReady ? "yes" : "no" },
    headers: async () => [
        {
            source: "/:path*",
            headers: securityHeaders({
                supabase: process.env.NEXT_PUBLIC_SUPABASE_URL,
                development: process.env.NODE_ENV === "development",
            }),
        },
        {
            source: "/models/avatar/:version([0-9a-f]{8,})/:file",
            headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
        },
        { source: "/maintainer/:path*", headers: [NOT_LISTED] },
        {
            // Only versioned folders. A hex version keeps other subfolders out.
            source: "/:dir(models|wasm|ort)/:version([0-9a-f]{8,})/:file",
            headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
        },
    ],
    pageExtensions: [...(process.env.NODE_ENV === "development" ? ["dev.tsx"] : []), "tsx", "ts"],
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
