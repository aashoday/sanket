"use client";

import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { currentTheme, setTheme, subscribeTheme, type Theme } from "@/lib/theme";

const themes: Theme[] = ["system", "light", "dark"];

export function ThemeSwitch() {
    const theme = useSyncExternalStore(subscribeTheme, currentTheme, () => "system");
    return (
        <div role="group" aria-label="Theme" className="flex gap-2">
            {themes.map((name) => (
                <Button
                    key={name}
                    variant={theme === name ? "default" : "outline"}
                    aria-pressed={theme === name}
                    className="min-h-target capitalize"
                    onClick={() => setTheme(name)}
                >
                    {name}
                </Button>
            ))}
        </div>
    );
}
