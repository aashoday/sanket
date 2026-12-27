import Link from "next/link";
import { NOT_READY } from "@/lib/practice/ready";
import { Feather } from "./feather";
import { PageHeading } from "./page-heading";

const PAGES = [
    { href: "/about", label: "About", feather: "yellow" },
    { href: "/privacy", label: "Privacy", feather: "teal" },
    { href: "/limits", label: "Limits", feather: "mint" },
    { href: "/credits", label: "Credits", feather: "blue" },
] as const;

type InfoPageProps = {
    /** The address of this page. The menu marks it as the current page. */
    href: (typeof PAGES)[number]["href"];
    title: string;
    /** One or two short sentences under the title. */
    intro: string;
    children: React.ReactNode;
};

/** The shared layout of About, Privacy, Limits and Credits: a row of links on mobile, a side menu on desktop. */
export function InfoPage({ href, title, intro, children }: InfoPageProps) {
    const { feather } = PAGES.find((page) => page.href === href)!;
    return (
        <div className="grid gap-6 md:grid-cols-[11rem_minmax(0,1fr)] md:gap-16 md:py-4">
            <nav
                aria-label="About Sanket"
                className="grid grid-cols-4 gap-1 self-start md:sticky md:top-24 md:grid-cols-1"
            >
                {PAGES.map(({ href: target, label }) => (
                    <Link
                        key={target}
                        href={target}
                        aria-current={target === href ? "page" : undefined}
                        className={`flex min-h-12 items-center justify-center rounded-lg px-2 md:justify-start md:px-4 ${
                            target === href
                                ? "bg-primary font-bold text-primary-foreground"
                                : "font-semibold hover:bg-muted"
                        }`}
                    >
                        {label}
                    </Link>
                ))}
            </nav>
            <div>
                <div className="grid grid-cols-[2.75rem_1fr] items-start gap-4 md:grid-cols-[4rem_1fr] md:items-center md:gap-7">
                    <svg viewBox="-60 -78 120 312" aria-hidden="true">
                        <Feather colour={feather} />
                    </svg>
                    <div>
                        <PageHeading>{title}</PageHeading>
                        <p className="mt-3 text-lg md:text-xl">{intro}</p>
                    </div>
                </div>
                {/* It goes away when the checker is on the site (#208). */}
                {NOT_READY && (
                    <p className="mt-6 rounded-lg border p-3">
                        <strong>Sanket is not finished.</strong> {NOT_READY} These pages tell you
                        how everything will work.
                    </p>
                )}
                <div className="mt-8">{children}</div>
            </div>
        </div>
    );
}

export function InfoSection({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <section className="grid gap-x-8 gap-y-3 border-t py-6 lg:grid-cols-[14rem_1fr]">
            <h2 className="text-2xl leading-tight font-extrabold">{title}</h2>
            <div className="max-w-[65ch] space-y-3">{children}</div>
        </section>
    );
}
