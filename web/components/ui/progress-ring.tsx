type Props = { value: number; max: number; label: string };

export function ProgressRing({ value, max, label }: Props) {
    const percent = max > 0 ? Math.round(Math.min(Math.max(value / max, 0), 1) * 100) : 0;
    return (
        <div
            role="progressbar"
            aria-label={label}
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="relative grid size-16 place-items-center"
        >
            <svg aria-hidden viewBox="0 0 64 64" className="absolute inset-0 -rotate-90 fill-none">
                <circle cx="32" cy="32" r="28" strokeWidth="7" className="stroke-secondary" />
                <circle
                    cx="32"
                    cy="32"
                    r="28"
                    strokeWidth="7"
                    pathLength={100}
                    strokeDasharray={`${percent} 100`}
                    className="stroke-saffron"
                />
            </svg>
            <span className="text-[13px] font-bold">{percent}%</span>
        </div>
    );
}
