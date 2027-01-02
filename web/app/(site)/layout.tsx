import { OfflineGate } from "@/components/offline-gate";
import { ProgressProvider } from "@/components/progress-provider";
import { RouteFocus } from "@/components/route-focus";
import { SiteFooter } from "@/components/site-footer";
import { BottomNav, TopNav } from "@/components/site-nav";
import { SoundPrompt } from "@/components/sound-prompt";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
    return (
        <ProgressProvider>
            <a
                href="#main"
                className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-background focus:p-3"
            >
                Skip to content
            </a>
            <TopNav />
            <SoundPrompt />
            <main id="main" tabIndex={-1} className="mx-auto w-full max-w-280 flex-1 p-4 md:p-8">
                <OfflineGate>{children}</OfflineGate>
            </main>
            <SiteFooter />
            <BottomNav />
            <RouteFocus />
        </ProgressProvider>
    );
}
