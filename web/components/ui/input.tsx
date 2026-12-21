"use client";

import { Input as Primitive } from "@base-ui/react/input";

export function Input(props: Omit<Primitive.Props, "className">) {
    return (
        <Primitive
            className="min-h-13 w-full rounded-lg border-2 border-input bg-card px-4 text-base placeholder:text-muted-foreground"
            {...props}
        />
    );
}
