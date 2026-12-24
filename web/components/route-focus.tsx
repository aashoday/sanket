"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/** Focuses the page heading after a route change, but not on the first load. */
export function RouteFocus() {
    const pathname = usePathname();
    const previous = useRef(pathname);

    useEffect(() => {
        if (previous.current === pathname) return;
        previous.current = pathname;
        const main = document.querySelector("main");
        if (!main) return;

        const focusHeading = () => {
            const heading = main.querySelector("h1");
            heading?.focus();
            return heading !== null;
        };
        if (focusHeading()) return;

        // The loading screen has no heading, so wait for the page to arrive.
        const observer = new MutationObserver(() => {
            if (focusHeading()) observer.disconnect();
        });
        observer.observe(main, { childList: true, subtree: true });
        return () => observer.disconnect();
    }, [pathname]);

    return null;
}
