export default function Loading() {
    return (
        <div role="status">
            <p>Loading your course…</p>
            <div aria-hidden="true" className="mt-4 grid gap-3 md:grid-cols-3">
                {[1, 2, 3].map((card) => (
                    <div key={card} className="h-32 rounded-lg bg-muted" />
                ))}
            </div>
        </div>
    );
}
