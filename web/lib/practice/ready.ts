/**
 * True if the files of the sign checker were on the site when it was built. They are not in git
 * (web/README.md), so a site without them must say that Practice is not ready. next.config.ts
 * looks for the files.
 */
export const CHECKER_READY = process.env.CHECKER_READY === "yes";

/** What is not finished on this site. Home and the info pages say it. */
export const NOT_READY = CHECKER_READY
    ? "The lessons are not ready yet."
    : "The lessons and Practice are not ready yet.";
