export default function SiteLayout({ children }: { children: React.ReactNode }) {
    return (
        <main id="main" className="mx-auto w-full max-w-280 flex-1 p-4 md:p-8">
            {children}
        </main>
    );
}
