import { useEffect, useRef, useState } from "react";

/**
 * Asks before the learner leaves a page with answers that are not saved. While `active`, the Back
 * button of the browser opens the question, and the browser itself asks at a reload or a closed tab.
 * Gives [asking, setAsking] for the dialog.
 */
export function useLeaveGuard(active: boolean) {
    const [asking, setAsking] = useState(false);
    /** True while the history has our extra entry for this page. */
    const extra = useRef(false);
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
            if (window.location.href !== page) return;
            stay();
            setAsking(true);
        };
        const onUnload = (event: BeforeUnloadEvent) => event.preventDefault();
        if (!extra.current) stay();
        extra.current = true;
        window.addEventListener("popstate", onBack);
        window.addEventListener("beforeunload", onUnload);
        return () => {
            window.removeEventListener("popstate", onBack);
            window.removeEventListener("beforeunload", onUnload);
        };
    }, [active]);
    return [asking, setAsking] as const;
}
