"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { loadChecker } from "@/lib/practice/checker";
import { shareChecker, type CheckerSource } from "@/lib/practice/source";

const CheckerContext = createContext<CheckerSource<HTMLCanvasElement> | null>(null);

/** Gives all Practice pages the same checker. It loads only when a page asks for it. */
export function CheckerProvider({ children }: { children: React.ReactNode }) {
    const [source] = useState(() => shareChecker(loadChecker));
    useEffect(() => () => source.reset(), [source]);
    return <CheckerContext value={source}>{children}</CheckerContext>;
}

export function useChecker(): CheckerSource<HTMLCanvasElement> {
    const source = useContext(CheckerContext);
    if (!source) throw new Error("useChecker needs a CheckerProvider around it.");
    return source;
}
