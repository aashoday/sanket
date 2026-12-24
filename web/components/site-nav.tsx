"use client";

import { BookOpen, ChartColumn, Hand, House } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ProgressSummary } from "./progress-summary";

const TABS = [
    { href: "/", label: "Home", Icon: House },
    { href: "/learn", label: "Learn", Icon: BookOpen },
    { href: "/practice", label: "Practice", Icon: Hand },
    { href: "/progress", label: "Progress", Icon: ChartColumn },
];

function useIsCurrent() {
    const pathname = usePathname();
    return (href: string) =>
        href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

const LINK = "flex min-h-target min-w-target items-center justify-center rounded-lg px-3";
const CURRENT = "bg-primary font-bold text-primary-foreground";

export function TopNav() {
    const isCurrent = useIsCurrent();
    return (
        <header className="hidden border-b md:flex md:pr-8">
            <nav aria-label="Main" className="mx-auto flex w-full max-w-280 gap-2 px-8 py-2">
                {[...TABS, { href: "/about", label: "About" }].map(({ href, label }) => (
                    <Link
                        key={href}
                        href={href}
                        aria-current={isCurrent(href) ? "page" : undefined}
                        className={`${LINK} ${isCurrent(href) ? CURRENT : ""}`}
                    >
                        {label}
                    </Link>
                ))}
            </nav>
            <ProgressSummary />
        </header>
    );
}

export function BottomNav() {
    const isCurrent = useIsCurrent();
    return (
        <nav
            aria-label="Tabs"
            className="sticky bottom-0 grid grid-cols-4 gap-1 border-t bg-background p-1 md:hidden"
        >
            {TABS.map(({ href, label, Icon }) => (
                <Link
                    key={href}
                    href={href}
                    aria-current={isCurrent(href) ? "page" : undefined}
                    className={`${LINK} flex-col text-sm ${isCurrent(href) ? CURRENT : ""}`}
                >
                    <Icon aria-hidden="true" className="size-5" />
                    {label}
                </Link>
            ))}
        </nav>
    );
}
