import { Heart, Info, ShieldCheck, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { PageHeading } from "./page-heading";
import { Card } from "./ui/card";

const PAGES = [
    { href: "/about", label: "About", Icon: Info },
    { href: "/privacy", label: "Privacy", Icon: ShieldCheck },
    { href: "/limits", label: "Limits", Icon: TriangleAlert },
    { href: "/credits", label: "Credits", Icon: Heart },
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
    return (
        <div className="grid gap-6 md:grid-cols-[12rem_1fr] md:gap-12">
            <nav aria-label="About Sanket" className="flex flex-wrap gap-2 md:flex-col">
                {PAGES.map(({ href: target, label, Icon }) => (
                    <Link
                        key={target}
                        href={target}
                        aria-current={target === href ? "page" : undefined}
                        className={`flex min-h-target min-w-target items-center gap-2 rounded-lg px-3 ${
                            target === href ? "bg-primary font-bold text-primary-foreground" : ""
                        }`}
                    >
                        <Icon aria-hidden="true" className="size-5" />
                        {label}
                    </Link>
                ))}
            </nav>
            <div>
                <PageHeading>{title}</PageHeading>
                <p className="mt-2 text-lg">{intro}</p>
                {/* Remove this note when Learn (#210) and Practice (#212) work. */}
                <p className="mt-4 rounded-lg border p-3">
                    <strong>Sanket is not finished.</strong> Learn and Practice are not ready yet.
                    These pages tell you how they will work.
                </p>
                <div className="mt-6 grid gap-4 md:grid-cols-2">{children}</div>
            </div>
        </div>
    );
}

export function InfoCard({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <Card>
            <h2 className="text-lg font-bold">{title}</h2>
            <div className="mt-2 space-y-2">{children}</div>
        </Card>
    );
}
