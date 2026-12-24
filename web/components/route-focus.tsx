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

        // A hidden heading from the previous page cannot take focus, so try each one.
        const focusHeading = () =>
            Array.from(main.querySelectorAll("h1")).some((heading) => {
                if (heading.closest("[data-offline]")) return false;
                heading.focus();
                return document.activeElement === heading;
            });
        if (focusHeading()) return;

        // The loading screen has no heading, so wait for the page to arrive.
        // Stop waiting if focus moves, because the user chose another place.
        const cancel = () => {
            observer.disconnect();
            document.removeEventListener("focusin", cancel);
        };
        const observer = new MutationObserver(() => {
            if (focusHeading()) cancel();
        });
        observer.observe(main, { childList: true, subtree: true });
        document.addEventListener("focusin", cancel);
        return cancel;
    }, [pathname]);

    return null;
}
