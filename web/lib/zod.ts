import { z } from "zod";

/**
 * Import `z` from here, not from "zod". Zod tries `eval` to make its checks faster. Our browser
 * rules refuse `eval` (lib/security-headers.ts), so each page would report an error. This turns
 * it off, and it must run before the first schema is made.
 */
z.config({ jitless: true });

export { z };
