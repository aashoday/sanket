import { existsSync } from "node:fs";
import { join } from "node:path";
import type { NextConfig } from "next";

import CHECKER_FILES from "./lib/practice/checker-files.json";
import { NOT_LISTED, securityHeaders } from "./lib/security-headers";

/** The files that Practice loads. They are not in git: scripts/checker-files.mjs gets them. */
const checkerReady = CHECKER_FILES.every(({ file }) => existsSync(join(__dirname, "public", file)));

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
        { source: "/maintainer/:path*", headers: [NOT_LISTED] },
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
