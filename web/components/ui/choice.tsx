import { Button } from "@/components/ui/button";

/** Two or more buttons of which one is on, such as On and Off. */
export function Choice<T extends string>({
    label,
    options,
    value,
    onChoose,
}: {
    label: string;
    options: Record<T, string>;
    /** Null while the page does not know it yet. Then no button is pressed. */
    value: T | null;
    onChoose: (value: T, button: Element) => void;
}) {
    return (
        <div role="group" aria-label={label} className="flex gap-2">
            {(Object.keys(options) as T[]).map((name) => (
                <Button
                    key={name}
                    variant={value === name ? "chosen" : "outline"}
                    aria-pressed={value === name}
                    className="min-w-20"
                    onClick={(event) => onChoose(name, event.currentTarget)}
                >
                    {options[name]}
                </Button>
            ))}
        </div>
    );
}
