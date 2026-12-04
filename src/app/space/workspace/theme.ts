import { getSiteTheme, setSiteTheme } from "../../theme-toggle.tsx";
export type SpaceTheme = "light" | "dark";
export const THEME_KEY = "itsha_space_theme";
export const THEMES: {
    key: SpaceTheme;
    name: string;
    hint: string;
    icon: string;
}[] = [
    { key: "light", name: "Light", hint: "Paper and hairlines",
        icon: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 4V2M12 22v-2M4.93 4.93 3.51 3.51M20.49 20.49l-1.41-1.41M4 12H2M22 12h-2M4.93 19.07l-1.42 1.42M20.49 3.51l-1.41 1.41" },
    { key: "dark", name: "Dark", hint: "Ink and low light",
        icon: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8" }
];
const isTheme = (v: unknown): v is SpaceTheme => v === "light" || v === "dark";
export function loadTheme(): SpaceTheme | null {
    try {
        const v = localStorage.getItem(THEME_KEY);
        return isTheme(v) ? v : null;
    }
    catch {
        return null;
    }
}
export function saveTheme(t: SpaceTheme) {
    try {
        localStorage.setItem(THEME_KEY, t);
    }
    catch { }
}
export function resolveTheme(stored: SpaceTheme | null): SpaceTheme {
    return stored ?? getSiteTheme();
}
export function applyColorScheme(t: SpaceTheme) {
    const root = document.documentElement;
    if (!root.hasAttribute("data-admin-root") && root.style.colorScheme !== t)
        root.style.colorScheme = t;
}
export function commitTheme(t: SpaceTheme) {
    saveTheme(t);
    applyColorScheme(t);
    setSiteTheme(t);
}
export function clearTheme(): SpaceTheme {
    const sys: SpaceTheme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    try {
        localStorage.removeItem(THEME_KEY);
        localStorage.removeItem("itsha-theme");
    }
    catch { }
    applyColorScheme(sys);
    if (!document.documentElement.hasAttribute("data-admin-root"))
        document.documentElement.dataset.theme = sys;
    return sys;
}
const freezeCancel = new WeakMap<HTMLElement, () => void>();
export function freezeThemeTransitions(target?: HTMLElement | null) {
    if (typeof document === "undefined")
        return;
    const el = target ?? document.querySelector<HTMLElement>(".tw");
    if (!el)
        return;
    if (!el.hasAttribute("data-ws-theme-switching"))
        el.setAttribute("data-ws-theme-switching", "");
    freezeCancel.get(el)?.();
    let raf1 = 0, raf2 = 0;
    raf1 = window.requestAnimationFrame(() => {
        raf1 = 0;
        raf2 = window.requestAnimationFrame(() => {
            raf2 = 0;
            freezeCancel.delete(el);
            el.removeAttribute("data-ws-theme-switching");
        });
    });
    freezeCancel.set(el, () => {
        if (raf1)
            window.cancelAnimationFrame(raf1);
        if (raf2)
            window.cancelAnimationFrame(raf2);
    });
}
