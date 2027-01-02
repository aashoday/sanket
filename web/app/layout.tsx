import type { Metadata } from "next";
import { Anek_Latin, Atkinson_Hyperlegible_Next } from "next/font/google";
import "./globals.css";
import { SITE_URL } from "@/lib/site";
import { themeScript } from "@/lib/theme";

const body = Atkinson_Hyperlegible_Next({
    variable: "--font-body",
    subsets: ["latin"],
    adjustFontFallback: false,
    fallback: ["system-ui", "sans-serif"],
});

const display = Anek_Latin({
    variable: "--font-display",
    subsets: ["latin"],
});

export const metadata: Metadata = {
    metadataBase: new URL(SITE_URL),
    title: "Sanket",
    description: "Indian Sign Language learning and practice",
    // Next.js copies the title and the description of each page into these tags.
    openGraph: { type: "website", siteName: "Sanket", locale: "en_IN" },
    twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
    return (
        <html
            lang="en"
            suppressHydrationWarning
            className={`${body.variable} ${display.variable} h-full antialiased`}
        >
            <head>
                <script dangerouslySetInnerHTML={{ __html: themeScript }} />
            </head>
            <body className="min-h-full flex flex-col">{children}</body>
        </html>
    );
}
