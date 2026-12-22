export type Theme = "light" | "dark" | "system";
export const THEME_KEY = "sanket-theme";
const THEME_EVENT = "sanket-theme-change";

export function isDark(preference: string | null, systemDark: boolean): boolean {
    return preference === "dark" || (preference !== "light" && systemDark);
}

export const themeScript = `(() => {
const isDark = ${isDark};
const root = document.documentElement;
const media = matchMedia("(prefers-color-scheme: dark)");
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
    return saved === "light" || saved === "dark" ? saved : "system";
}

export function setTheme(theme: Theme): void {
    document.documentElement.dataset.theme = theme;
    try {
        localStorage.setItem(THEME_KEY, theme);
    } catch {}
    window.dispatchEvent(new Event(THEME_EVENT));
}

export function subscribeTheme(onChange: () => void): () => void {
    window.addEventListener(THEME_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
        window.removeEventListener(THEME_EVENT, onChange);
        window.removeEventListener("storage", onChange);
    };
}
