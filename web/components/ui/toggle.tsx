"use client";

import { Toggle as Primitive } from "@base-ui/react/toggle";

export const pill =
    "min-h-target min-w-target rounded-full border-2 border-input bg-card px-4 text-sm font-bold";

export function Toggle(props: Omit<Primitive.Props, "className">) {
    return (
        <Primitive
            className={`${pill} aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-primary`}
            {...props}
        />
    );
}
