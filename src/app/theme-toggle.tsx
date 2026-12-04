"use client";
import { useEffect } from "react";
const THEME_STORAGE_KEY = "itsha-theme";
type Theme = "light" | "dark";
function isTheme(value: string | null): value is Theme {
    return value === "light" || value === "dark";
}
function applyTheme(theme: Theme) {
    const root = document.documentElement;
    if (root.hasAttribute("data-admin-root"))
        return;
    if (root.dataset.theme !== theme)
        root.dataset.theme = theme;
    if (root.style.colorScheme !== theme)
        root.style.colorScheme = theme;
}
export function restoreSiteTheme() {
    let theme: string | null = null;
    try {
        theme = window.localStorage.getItem(THEME_STORAGE_KEY);
    }
    catch {
        return;
    }
    applyTheme(isTheme(theme) ? theme : window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
}
export function getSiteTheme(): Theme {
    return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}
export function setSiteTheme(theme: Theme) {
    applyTheme(theme);
    try {
        window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    }
    catch {
    }
}
export function toggleSiteTheme() {
    setSiteTheme(getSiteTheme() === "dark" ? "light" : "dark");
}
export function useSiteThemeSync() {
    useEffect(() => {
        const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
        const syncWithSystemTheme = (event: MediaQueryListEvent) => {
            try {
                if (isTheme(window.localStorage.getItem(THEME_STORAGE_KEY)))
                    return;
            }
            catch {
            }
            applyTheme(event.matches ? "dark" : "light");
        };
        const syncAcrossTabs = (event: StorageEvent) => {
            if (event.key === THEME_STORAGE_KEY && isTheme(event.newValue)) {
                applyTheme(event.newValue);
            }
        };
        mediaQuery.addEventListener("change", syncWithSystemTheme);
        window.addEventListener("storage", syncAcrossTabs);
        return () => {
            mediaQuery.removeEventListener("change", syncWithSystemTheme);
            window.removeEventListener("storage", syncAcrossTabs);
        };
    }, []);
}
const MOON = "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z";
export function ThemeToggleInline({ className = "" }: {
    className?: string;
}) {
    useSiteThemeSync();
    return (<button type="button" onClick={toggleSiteTheme} aria-label="Toggle light and dark theme" className={`inline-flex items-center gap-1.5 transition hover:text-zinc-600 dark:hover:text-zinc-300 ${className}`}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3 w-3 dark:hidden">
        <path strokeLinecap="round" strokeLinejoin="round" d={MOON}/>
      </svg>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="hidden h-3 w-3 dark:block">
        <circle cx="12" cy="12" r="3.75"/>
        <path strokeLinecap="round" d="M12 2.25v2M12 19.75v2M21.75 12h-2M4.25 12h-2M18.9 5.1l-1.4 1.4M6.5 17.5l-1.4 1.4M18.9 18.9l-1.4-1.4M6.5 6.5 5.1 5.1"/>
      </svg>
      <span className="dark:hidden">Dark mode</span>
      <span className="hidden dark:inline">Light mode</span>
    </button>);
}
export function ThemeToggle() {
    useSiteThemeSync();
    return (<button type="button" onClick={toggleSiteTheme} aria-label="Toggle light and dark theme" title="Toggle color theme" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-600 shadow-sm transition hover:bg-zinc-100 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-[18px] w-[18px] dark:hidden">
        <path strokeLinecap="round" strokeLinejoin="round" d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>
      </svg>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="hidden h-[18px] w-[18px] dark:block">
        <circle cx="12" cy="12" r="3.75"/>
        <path strokeLinecap="round" d="M12 2.25v2M12 19.75v2M21.75 12h-2M4.25 12h-2M18.9 5.1l-1.4 1.4M6.5 17.5l-1.4 1.4M18.9 18.9l-1.4-1.4M6.5 6.5 5.1 5.1"/>
      </svg>
    </button>);
}
