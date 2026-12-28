import { existsSync } from "node:fs";
import { join } from "node:path";
import type { NextConfig } from "next";

import CHECKER_FILES from "./lib/practice/checker-files.json";

/**
 * MediaPipe, which finds the hands in Practice, sends usage and speed data to Google. This header
 * tells the browser to refuse every connection to another site, so nothing is sent. The camera
 * video never leaves the device in any case. Add a site here only if the browser must talk to it,
 * and then change the Privacy page too.
 *
 * The avatar needs two more: our own Supabase project, which holds its files, and `blob:`, which
 * is a picture inside a file that the browser already has. `blob:` cannot reach another site.
 */
const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL;
const CONNECT_ONLY_HERE = ["connect-src 'self' blob:", supabase && new URL(supabase).origin]
    .filter(Boolean)
    .join(" ");

/** The files that Practice loads. They are not in git: scripts/checker-files.mjs gets them. */
const checkerReady = CHECKER_FILES.every(({ file }) => existsSync(join(__dirname, "public", file)));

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
