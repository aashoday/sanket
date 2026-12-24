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
        document.querySelector<HTMLElement>("main h1")?.focus();
    }, [pathname]);

    return null;
}
