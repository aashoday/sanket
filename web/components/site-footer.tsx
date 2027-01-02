import Link from "next/link";
import { SoundSwitch } from "./sound-switch";
import { ThemeSwitch } from "./ui/theme-switch";

const LINKS = ["About", "Privacy", "Limits", "Credits", "Settings"];

export function SiteFooter() {
    return (
        <footer className="border-t">
            <div className="mx-auto flex max-w-280 flex-wrap items-center gap-x-6 gap-y-3 px-4 py-4 md:px-8">
                {LINKS.map((label) => (
                    <Link
                        key={label}
                        href={`/${label.toLowerCase()}`}
                        className="flex min-h-target min-w-target items-center underline"
                    >
                        {label}
                    </Link>
                ))}
                <p>Sanket helps you practise. It can be wrong.</p>
                <div className="flex flex-wrap gap-x-6 gap-y-3 lg:ml-auto">
                    <SoundSwitch />
                    <ThemeSwitch />
                </div>
            </div>
        </footer>
    );
}
