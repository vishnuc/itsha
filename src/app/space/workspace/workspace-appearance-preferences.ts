"use client";
import { useCallback, useSyncExternalStore } from "react";
import { migrateSoundId } from "./audio/focus-music/genres.ts";
export type WorkspaceAppearancePreferences = {
    theme?: "light" | "dark" | null;
    sound?: string | null;
};
type Theme = WorkspaceAppearancePreferences["theme"];
type Sound = WorkspaceAppearancePreferences["sound"];
type Store = {
    value: WorkspaceAppearancePreferences;
    listeners: Set<() => void>;
    volatile: boolean;
};
const EMPTY: WorkspaceAppearancePreferences = Object.freeze({});
const stores = new Map<string, Store>();
const SOUND_ID = /^[a-z0-9-]{1,64}$/i;
const keyFor = (userId: string, spaceId: string) => `itsha_workspace_appearance_v1:${JSON.stringify([userId, spaceId])}`;
const isTheme = (value: unknown): value is Exclude<Theme, undefined> => value === null || value === "light" || value === "dark";
const isSound = (value: unknown): value is Exclude<Sound, undefined> => value === null || typeof value === "string" && SOUND_ID.test(value);
function parse(raw: string | null): WorkspaceAppearancePreferences {
    try {
        if (!raw || raw.length > 4096)
            return EMPTY;
        const value: unknown = JSON.parse(raw);
        if (!value || typeof value !== "object" || Array.isArray(value))
            return EMPTY;
        const data = value as Record<string, unknown>;
        const next: WorkspaceAppearancePreferences = {};
        if (Object.prototype.hasOwnProperty.call(data, "theme") && isTheme(data.theme))
            next.theme = data.theme;
        if (Object.prototype.hasOwnProperty.call(data, "sound") && isSound(data.sound))
            next.sound = migrateSoundId(data.sound);
        return next;
    }
    catch {
        return EMPTY;
    }
}
function read(key: string): WorkspaceAppearancePreferences {
    try {
        return parse(localStorage.getItem(key));
    }
    catch {
        return EMPTY;
    }
}
function storeFor(key: string): Store {
    let store = stores.get(key);
    if (!store) {
        store = { value: read(key), listeners: new Set(), volatile: false };
        stores.set(key, store);
    }
    return store;
}
function publish(store: Store, value: WorkspaceAppearancePreferences) {
    if (store.value.theme === value.theme && store.value.sound === value.sound)
        return;
    store.value = value;
    store.listeners.forEach(notify => notify());
}
function latestValue(key: string, store: Store): WorkspaceAppearancePreferences {
    if (!store.volatile) {
        try {
            return parse(localStorage.getItem(key));
        }
        catch { }
    }
    return store.value;
}
function save(key: string, store: Store, value: WorkspaceAppearancePreferences) {
    try {
        if (value.theme === undefined && value.sound === undefined)
            localStorage.removeItem(key);
        else
            localStorage.setItem(key, JSON.stringify(value));
        store.volatile = false;
    }
    catch {
        store.volatile = true;
    }
    publish(store, value);
}
export function useWorkspaceAppearancePreferences(userId: string, spaceId: string): {
    value: WorkspaceAppearancePreferences;
    setTheme: (theme: Theme) => void;
    setSound: (sound: Sound) => void;
    reset: () => void;
} {
    const key = keyFor(userId, spaceId);
    const subscribe = useCallback((notify: () => void) => {
        const store = storeFor(key);
        if (!store.listeners.size && !store.volatile)
            publish(store, read(key));
        store.listeners.add(notify);
        const onStorage = (event: StorageEvent) => {
            if (event.key !== null && event.key !== key)
                return;
            if (event.storageArea) {
                try {
                    if (event.storageArea !== window.localStorage)
                        return;
                }
                catch {
                    return;
                }
            }
            let next = event.key === null ? EMPTY : parse(event.newValue);
            try {
                next = parse(localStorage.getItem(key));
            }
            catch { }
            store.volatile = false;
            publish(store, next);
        };
        window.addEventListener("storage", onStorage);
        return () => {
            store.listeners.delete(notify);
            window.removeEventListener("storage", onStorage);
        };
    }, [key]);
    const getSnapshot = useCallback(() => storeFor(key).value, [key]);
    const value = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
    const setTheme = useCallback((theme: Theme) => {
        if (theme !== undefined && !isTheme(theme))
            return;
        const store = storeFor(key), next = { ...latestValue(key, store) };
        if (theme === undefined)
            delete next.theme;
        else
            next.theme = theme;
        save(key, store, next);
    }, [key]);
    const setSound = useCallback((sound: Sound) => {
        if (sound !== undefined && !isSound(sound))
            return;
        const store = storeFor(key), next = { ...latestValue(key, store) };
        if (sound === undefined)
            delete next.sound;
        else
            next.sound = sound;
        save(key, store, next);
    }, [key]);
    const reset = useCallback(() => {
        const store = storeFor(key);
        save(key, store, EMPTY);
    }, [key]);
    return { value, setTheme, setSound, reset };
}
