/** The page's h1. tabIndex -1 lets code move focus to it after a route change. */
export function PageHeading({ children }: { children: React.ReactNode }) {
    return (
        <h1
            tabIndex={-1}
            className="text-4xl leading-none font-extrabold tracking-tight md:text-5xl"
        >
            {children}
        </h1>
    );
}
