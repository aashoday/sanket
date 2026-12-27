"use client";

import { Toggle as Primitive } from "@base-ui/react/toggle";
import { cn } from "cn";

export const pill =
    "min-h-target min-w-target rounded-full border-2 border-input bg-card px-4 text-sm font-bold";

export function Toggle({
    className,
    ...props
}: Omit<Primitive.Props, "className"> & { className?: string }) {
    return (
        <Primitive
            className={cn(
                pill,
                "aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-primary",
                className,
            )}
            {...props}
        />
    );
}
