export default function Loading() {
    return (
        <div role="status">
            <p className="font-heading text-2xl font-extrabold">Loading your course…</p>
            <div aria-hidden="true" className="animate-pulse">
                <div className="mt-5 mb-8 h-55 rounded-xl bg-stage" />
                {[1, 2, 3, 4].map((row) => (
                    <div
                        key={row}
                        className="mb-6 grid grid-cols-[5rem_1fr] items-center gap-6 md:grid-cols-[8rem_1fr]"
                    >
                        <div className="h-18 rounded-lg bg-stage" />
                        <div>
                            <div className="h-5 w-2/5 rounded-sm bg-stage" />
                            <div className="mt-3 h-4 w-2/3 rounded-sm bg-stage" />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
