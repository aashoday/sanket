export type Theme = "light" | "dark";
export const THEME_KEY = "sanket-theme";
const THEME_EVENT = "sanket-theme-change";
const DARK = "(prefers-color-scheme: dark)";

/** The choice of the learner. Without one, the theme of the device. */
export function isDark(preference: string | null, systemDark: boolean): boolean {
    return preference === "dark" || (preference !== "light" && systemDark);
}

export const themeScript = `(() => {
const isDark = ${isDark};
const root = document.documentElement;
const media = matchMedia("${DARK}");
const apply = () => {
    let saved = root.dataset.theme;
    try { saved = saved || localStorage.getItem("${THEME_KEY}"); } catch {}
    root.classList.toggle("dark", isDark(saved, media.matches));
};
apply();
media.addEventListener("change", apply);
window.addEventListener("${THEME_EVENT}", apply);
window.addEventListener("storage", (e) => {
    if (e.key !== null && e.key !== "${THEME_KEY}") return;
    let current = e.newValue;
    try { current = localStorage.getItem("${THEME_KEY}"); } catch {}
    if (current) root.dataset.theme = current;
    else delete root.dataset.theme;
    apply();
});
})();`;

export function currentTheme(): Theme {
    let saved = document.documentElement.dataset.theme;
    try {
        saved = saved || localStorage.getItem(THEME_KEY) || undefined;
    } catch {}
    return isDark(saved ?? null, matchMedia(DARK).matches) ? "dark" : "light";
}

export function setTheme(theme: Theme): void {
    document.documentElement.dataset.theme = theme;
    try {
        localStorage.setItem(THEME_KEY, theme);
    } catch {}
    window.dispatchEvent(new Event(THEME_EVENT));
}

/** Changes the theme. The new colours spread out from the button, if the learner allows motion. */
export function revealTheme(theme: Theme, button: Element): void {
    const root = document.documentElement;
    const dark = root.classList.contains("dark");
    const willBeDark = theme === "dark";
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (dark === willBeDark || still || !document.startViewTransition) {
        setTheme(theme);
        return;
    }
    const box = button.getBoundingClientRect();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document
        .startViewTransition(() => setTheme(theme))
        .ready.then(() =>
            root.animate(
                {
                    clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`],
                },
                {
                    duration: 520,
                    easing: "cubic-bezier(0.4, 0, 0.2, 1)",
                    pseudoElement: "::view-transition-new(root)",
                },
            ),
        )
        // The browser can skip the transition, for example in a hidden tab. The theme still changes.
        .catch(() => {});
}

export function subscribeTheme(onChange: () => void): () => void {
    window.addEventListener(THEME_EVENT, onChange);
    window.addEventListener("storage", onChange);
    const device = matchMedia(DARK);
    device.addEventListener("change", onChange);
    return () => {
        device.removeEventListener("change", onChange);
        window.removeEventListener(THEME_EVENT, onChange);
        window.removeEventListener("storage", onChange);
    };
}
