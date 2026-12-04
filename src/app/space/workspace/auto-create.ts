"use client";
import { useEffect, useState } from "react";
import { PREFERENCES_EVENT, cachedPreferences, loadPreferences, type Preferences } from "../../../local/adapters/unit_8636b9f6e4887382.ts";
export const AUTO_CREATE_KEY = "auto_create_apps";
export const autoCreateOn = (p: Preferences | null | undefined) => p?.[AUTO_CREATE_KEY] !== false;
export function useAutoCreate(): boolean | null {
    const [on, setOn] = useState<boolean | null>(() => { const p = cachedPreferences(); return p ? autoCreateOn(p) : null; });
    useEffect(() => {
        let live = true;
        loadPreferences().then(p => {
            if (live)
                setOn(autoCreateOn(p));
        }, () => {
            if (live)
                setOn(o => o ?? true);
        });
        const changed = (e: Event) => {
            const d = (e as CustomEvent<{
                key: string;
                value: unknown;
            }>).detail;
            if (d?.key === AUTO_CREATE_KEY)
                setOn(d.value !== false);
        };
        window.addEventListener(PREFERENCES_EVENT, changed);
        return () => { live = false; window.removeEventListener(PREFERENCES_EVENT, changed); };
    }, []);
    return on;
}
export function uniqueAppName(base: string, taken: Iterable<string | null | undefined>): string {
    const name = base.trim() || "App", used = new Set<string>();
    for (const t of taken)
        if (t)
            used.add(t.trim().toLowerCase());
    if (!used.has(name.toLowerCase()))
        return name;
    for (let n = 2;; n++)
        if (!used.has(`${name} ${n}`.toLowerCase()))
            return `${name} ${n}`;
}
