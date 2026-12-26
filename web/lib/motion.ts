/** True if the learner asked for less motion. CSS animations stop by themselves (globals.css). */
export function reducedMotion(): boolean {
    return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}
