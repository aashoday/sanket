"use client";

import { useSyncExternalStore } from "react";
import { Choice } from "@/components/ui/choice";
import { currentTheme, revealTheme, subscribeTheme } from "@/lib/theme";

export function ThemeSwitch() {
    // The server does not know the theme of the device.
    const theme = useSyncExternalStore(subscribeTheme, currentTheme, () => null);
    return (
        <Choice
            label="Theme"
            options={{ light: "Light", dark: "Dark" }}
            value={theme}
            onChoose={revealTheme}
        />
    );
}
