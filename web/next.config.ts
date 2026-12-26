import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    agentRules: false,
    experimental: {
        agentUpgrade: false,
    },
    async headers() {
        return [
            {
                source: "/:path*",
                headers: [{ key: "Permissions-Policy", value: "camera=(self)" }],
            },
        ];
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
