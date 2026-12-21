import { UserCheck, UserRound } from "lucide-react";
import { cn } from "cn";

export function ReviewChip({ reviewed }: { reviewed: boolean }) {
    const Icon = reviewed ? UserCheck : UserRound;
    return (
        <span
            className={cn(
                "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[13px] font-bold",
                reviewed
                    ? "border-match bg-match-soft text-match"
                    : "border-input text-muted-foreground",
            )}
        >
            <Icon aria-hidden className="size-4" />
            {reviewed ? "Reviewed by a signer" : "Not yet reviewed by a fluent signer"}
        </span>
    );
}
