/**
 * The rules that the browser gets with every page. docs/web/security-headers.md says why each one
 * is there and how to check them.
 */

type Header = { key: string; value: string };

type Options = {
    /** NEXT_PUBLIC_SUPABASE_URL, or nothing if Supabase is not set up. */
    supabase?: string;
    /**
     * `npm run dev`: React needs `eval` there to show its errors, and the test pages in /spike play
     * a video file from a `blob:` address. The real site never gets these two.
     */
    development?: boolean;
};

/**
 * MediaPipe, which finds the hands in Practice, sends usage and speed data to Google. This rule
 * tells the browser to refuse every connection to another site, so nothing is sent. The camera
 * video never leaves the device in any case. Add a site here only if the browser must talk to it,
 * and then change the Privacy page too.
 *
 * The avatar needs two more: our own Supabase project, which holds its files, and `blob:`, which
 * is a picture inside a file that the browser already has. `blob:` cannot reach another site.
 */
function connectRule(supabase?: string): string {
    return ["connect-src 'self' blob:", supabase && new URL(supabase).origin]
        .filter(Boolean)
        .join(" ");
}

/** The full policy. */
export function contentPolicy({ supabase, development = false }: Options): string {
    return [
        "default-src 'self'",
        // Next.js writes small scripts into each page, and they change when a page is made again.
        // So their hashes cannot be in a header, and 'unsafe-inline' is needed.
        `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${development ? " 'unsafe-eval'" : ""}`,
        // But no script in an attribute, such as <img onerror="...">.
        "script-src-attr 'none'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' blob:",
        "font-src 'self'",
        // The camera of Practice uses `srcObject`, which needs no rule.
        ...(development ? ["media-src 'self' blob:"] : []),
        connectRule(supabase),
        "worker-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'",
    ].join("; ");
}

/** The headers of every page and file. */
export function securityHeaders(options: Options): Header[] {
    return [
        { key: "Permissions-Policy", value: "camera=(self)" },
        // The Privacy page depends on the `connect-src` in it.
        { key: "Content-Security-Policy", value: contentPolicy(options) },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        // Another site cannot show our pages in a frame.
        { key: "X-Frame-Options", value: "DENY" },
    ];
}

/** The maintainer area is only for the team, so search engines must not list it. */
export const NOT_LISTED: Header = { key: "X-Robots-Tag", value: "noindex, nofollow" };
