import Link from "next/link";

const LINKS = ["About", "Privacy", "Limits", "Credits"];

export function SiteFooter() {
    return (
        <footer className="border-t">
            <div className="mx-auto flex max-w-280 flex-wrap items-center gap-4 px-4 py-2 md:px-8">
                {LINKS.map((label) => (
                    <Link
                        key={label}
                        href={`/${label.toLowerCase()}`}
                        className="flex min-h-target min-w-target items-center underline"
                    >
                        {label}
                    </Link>
                ))}
                <p className="md:ml-auto">Sanket helps you practise. It can be wrong.</p>
            </div>
        </footer>
    );
}
