"use client";

import { BookOpen, ChartColumn, Hand, House } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ProgressSummary } from "./progress-summary";
import { SettingsButton } from "./settings-button";
import { SoundButton } from "./sound-switch";
import { useScrolledAway } from "./use-scrolled-away";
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

/** A part that slides off the screen. With the keyboard focus inside, it comes back. */
const SLIDE =
    "pointer-events-auto transition-transform duration-200 focus-within:translate-y-0 motion-reduce:transition-none";

export function TopNav() {
    const isCurrent = useIsCurrent();
    const away = useScrolledAway();
    return (
        <header className="pointer-events-none sticky top-0 z-20">
            {/* Only this part slides away. The sound and settings buttons stay on the screen. */}
            <div className={`${SLIDE} border-b bg-background ${away ? "-translate-y-full" : ""}`}>
                <div className="mx-auto flex w-full max-w-280 items-center gap-2 py-2 pr-28 pl-3 min-[400px]:gap-3 min-[400px]:pl-4 md:gap-6 md:pr-34 md:pl-8">
                    <Link
                        href="/"
                        aria-label="Sanket, home"
                        className="flex min-h-target items-center text-primary"
                    >
                        <Wordmark className="w-20 min-[400px]:w-28" />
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
                    <div className="ml-auto">
                        <ProgressSummary />
                    </div>
                </div>
            </div>
            <div className="absolute inset-x-0 top-0 mx-auto flex max-w-280 justify-end px-2 py-2 md:px-8">
                <div
                    className={`pointer-events-auto flex rounded-xl border transition-colors ${
                        away ? "bg-background shadow-sm" : "border-transparent"
                    }`}
                >
                    <SoundButton />
                    <SettingsButton />
                </div>
            </div>
        </header>
    );
}

export function BottomNav() {
    const isCurrent = useIsCurrent();
    const away = useScrolledAway();
    return (
        <nav
            aria-label="Tabs"
            className={`${SLIDE} sticky bottom-0 z-20 grid grid-cols-4 gap-1 border-t bg-background p-1 md:hidden ${away ? "translate-y-full" : ""}`}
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
