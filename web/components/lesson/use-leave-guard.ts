import { useEffect, useState } from "react";

/**
 * Asks before the learner leaves a page with answers that are not saved. While `active`, the Back
 * button of the browser opens the question, and the browser itself asks at a reload or a closed tab.
 * Gives [asking, setAsking] for the dialog.
 */
export function useLeaveGuard(active: boolean) {
    const [asking, setAsking] = useState(false);
    useEffect(() => {
        if (!active) return;
        // One more entry for the same page, so that Back stays here and only asks.
        const stay = () => window.history.pushState(null, "", window.location.href);
        const onBack = () => {
            stay();
            setAsking(true);
        };
        const onUnload = (event: BeforeUnloadEvent) => event.preventDefault();
        stay();
        window.addEventListener("popstate", onBack);
        window.addEventListener("beforeunload", onUnload);
        return () => {
            window.removeEventListener("popstate", onBack);
            window.removeEventListener("beforeunload", onUnload);
        };
    }, [active]);
    return [asking, setAsking] as const;
}
