"use client";
import { useEffect, useState } from "react";
import { PREFERENCES_EVENT, cachedPreferences, loadPreferences } from "../../../local/adapters/unit_8636b9f6e4887382.ts";
import { TODO_PREFS_KEY, cleanTodoPrefs, type TodoPrefs } from "./todo-prefs-schema.ts";
export * from "./todo-prefs-schema.ts";
export function useTodoPrefs(): TodoPrefs {
    const [prefs, setPrefs] = useState<TodoPrefs>(() => cleanTodoPrefs(cachedPreferences()?.[TODO_PREFS_KEY]));
    useEffect(() => {
        let live = true;
        loadPreferences().then(p => {
            if (live)
                setPrefs(cleanTodoPrefs(p[TODO_PREFS_KEY]));
        }, () => { });
        const on = (e: Event) => {
            const d = (e as CustomEvent<{
                key: string;
                value: unknown;
            }>).detail;
            if (d?.key === TODO_PREFS_KEY)
                setPrefs(cleanTodoPrefs(d.value));
        };
        window.addEventListener(PREFERENCES_EVENT, on);
        return () => { live = false; window.removeEventListener(PREFERENCES_EVENT, on); };
    }, []);
    return prefs;
}
