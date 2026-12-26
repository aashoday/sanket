"use client";

import { BookOpen, ChartColumn, Hand, House } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ProgressSummary } from "./progress-summary";
import { SoundButton } from "./sound-switch";
import { Wordmark } from "./wordmark";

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
        <header className="sticky top-0 z-20 border-b bg-background">
            <div className="mx-auto flex w-full max-w-280 items-center gap-3 px-4 py-2 md:gap-6 md:px-8">
                <Link
                    href="/"
                    aria-label="Sanket, home"
                    className="flex min-h-target items-center text-primary"
                >
                    <Wordmark className="w-28" />
                </Link>
                <nav aria-label="Main" className="hidden gap-2 md:flex">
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
                <div className="ml-auto flex items-center gap-2 md:gap-4">
                    <ProgressSummary />
                    <SoundButton />
                </div>
            </div>
        </header>
    );
}

export function BottomNav() {
    const isCurrent = useIsCurrent();
    return (
        <nav
            aria-label="Tabs"
            className="sticky bottom-0 z-20 grid grid-cols-4 gap-1 border-t bg-background p-1 md:hidden"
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
