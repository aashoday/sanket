import { expect, it } from "vitest";

import config from "@/next.config";

// MediaPipe sends usage data to Google once a minute. Privacy says that this site stops it.
it("lets the browser connect only to this site, on every page and for every worker", async () => {
    const rules = await config.headers?.();
    expect(rules).toEqual([
        {
            source: "/:path*",
            headers: [
                { key: "Permissions-Policy", value: "camera=(self)" },
                { key: "Content-Security-Policy", value: "connect-src 'self'" },
            ],
        },
    ]);
});
