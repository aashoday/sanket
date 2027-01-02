import { useEffect, useState } from "react";
import { reducedMotion } from "@/lib/motion";

/** Near the top of the page nothing hides. */
const TOP = 96;
/** A smaller move is not a scroll, for example a finger that rests on the screen. */
const STEP = 8;

/**
 * True while the learner scrolls down, so that the bars can leave the screen. A scroll up brings
 * them back. With reduced motion they always stay.
 */
export function useScrolledAway(): boolean {
    const [away, setAway] = useState(false);
    useEffect(() => {
        let last = window.scrollY;
        const onScroll = () => {
            // A phone can scroll past the end and jump back. That is not a scroll up.
            const end = document.documentElement.scrollHeight - window.innerHeight;
            const y = Math.min(window.scrollY, end);
            if (y > TOP && Math.abs(y - last) < STEP) return;
            // At the end of the page the bars come back, so that no empty place is left.
            setAway(y > TOP && y < end - STEP && y > last && !reducedMotion());
            last = y;
        };
        // A larger window can show the end of the page without a scroll. Only the end counts: a phone
        // also sends "resize" when its address bar hides.
        const onResize = () => {
            const end = document.documentElement.scrollHeight - window.innerHeight;
            if (window.scrollY >= end - STEP) setAway(false);
        };
        // The learner can ask for less motion while the bars are away.
        const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
        const onMotion = () => {
            if (reducedMotion()) setAway(false);
        };
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onResize);
        motion?.addEventListener("change", onMotion);
        return () => {
            window.removeEventListener("scroll", onScroll);
            window.removeEventListener("resize", onResize);
            motion?.removeEventListener("change", onMotion);
        };
    }, []);
    return away;
}
