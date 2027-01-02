import { useEffect, useRef, useState } from "react";

/**
 * Asks before the learner leaves a page with answers that are not saved. While `active`, the Back
 * button of the browser opens the question, and the browser itself asks at a reload or a closed tab.
 * Gives `asking` and `setAsking` for the dialog, `close` for the close button, and `leave` for a
 * yes. `goHome` opens the page that the close button leads to. It must replace this page.
 */
export function useLeaveGuard(active: boolean, goHome: () => void) {
    const [asking, setAsking] = useState(false);
    /** True while the history has our extra entry for this page. */
    const extra = useRef(false);
    /** True if Back opened the question, and not the close button. */
    const byBack = useRef(false);
    /** True when the learner said yes. Then nothing asks again. */
    const leaving = useRef(false);
    useEffect(() => {
        if (!active) {
            // Nothing to lose now. Without the extra entry, one press on Back leaves again.
            if (extra.current) window.history.back();
            extra.current = false;
            return;
        }
        const page = window.location.href;
        // One more entry for the same page, so that Back stays here and only asks.
        const stay = () => window.history.pushState(null, "", page);
        const onBack = () => {
            // A jump to another page, for example from the history menu: it is too late to ask.
            if (leaving.current || window.location.href !== page) return;
            stay();
            byBack.current = true;
            setAsking(true);
        };
        const onUnload = (event: BeforeUnloadEvent) => {
            if (!leaving.current) event.preventDefault();
        };
        if (!extra.current) stay();
        extra.current = true;
        window.addEventListener("popstate", onBack);
        window.addEventListener("beforeunload", onUnload);
        return () => {
            window.removeEventListener("popstate", onBack);
            window.removeEventListener("beforeunload", onUnload);
        };
    }, [active]);

    /** Leaves, and takes both entries of this page out of the way of the next Back. */
    const leave = () => {
        if (leaving.current) return;
        if (!extra.current) return goHome();
        leaving.current = true;
        // Our extra entry is always the last one, so a length of 2 means no page before this one.
        if (byBack.current && window.history.length > 2) return window.history.go(-2);
        window.addEventListener("popstate", goHome, { once: true });
        window.history.back();
    };
    const close = () => {
        if (!active) return leave();
        byBack.current = false;
        setAsking(true);
    };
    return { asking, setAsking, close, leave };
}
