const LETTERS = [
    [
        0,
        "M80 17C70 5 57 0 43 0C20 0 5 9 5 26C5 44 22 47 43 50C67 53 83 58 83 75C83 92 65 100 43 100C25 100 10 95 0 83",
    ],
    [133, "M100 50A50 50 0 1 1 0 50A50 50 0 1 1 100 50M100 0V100"],
    [291, "M0 0V100M0 48A46 48 0 0 1 92 48V100"],
    [441, "M0 -58V100M76 0L0 64M30 40L80 100"],
    [567, "M1 50H100A50 50 0 1 0 84 87"],
    [711, "M28 -40V66A34 34 0 0 0 62 100H70M0 0H68"],
] as const;

/** The drawn word "sanket" in the current text colour. Give the link or heading around it a name. */
export function Wordmark({ className }: { className?: string }) {
    return (
        <svg viewBox="-16 -74 814 190" aria-hidden="true" className={className}>
            <g
                fill="none"
                stroke="currentColor"
                strokeWidth="30"
                strokeLinecap="round"
                strokeLinejoin="round"
            >
                {LETTERS.map(([x, d]) => (
                    <path key={x} transform={`translate(${x} 0)`} d={d} />
                ))}
            </g>
        </svg>
    );
}
