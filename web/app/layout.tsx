import type { Metadata } from "next";
import { Atkinson_Hyperlegible_Next, Bricolage_Grotesque } from "next/font/google";
import "./globals.css";
import { themeScript } from "@/lib/theme";

const body = Atkinson_Hyperlegible_Next({
    variable: "--font-body",
    subsets: ["latin"],
    adjustFontFallback: false,
    fallback: ["system-ui", "sans-serif"],
});

const display = Bricolage_Grotesque({
    variable: "--font-display",
    subsets: ["latin"],
});

export const metadata: Metadata = {
    title: "Sanket",
    description: "Indian Sign Language learning and practice",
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
