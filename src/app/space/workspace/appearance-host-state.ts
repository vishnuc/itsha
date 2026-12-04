import { useSyncExternalStore } from "react";
export type AppearanceHostSnapshot = {
    shown: boolean;
    only: boolean;
};
export type AppearanceHostStore = {
    get: () => AppearanceHostSnapshot;
    set: (shown: boolean, only?: boolean) => void;
    setShown: (shown: boolean) => void;
    subscribe: (listener: () => void) => () => void;
};
export function createAppearanceHostStore(initialShown: boolean, initialOnly: boolean): AppearanceHostStore {
    let snapshot: AppearanceHostSnapshot = { shown: initialShown, only: initialOnly };
    const listeners = new Set<() => void>();
    const emit = () => {
        for (const fn of listeners)
            fn();
    };
    return {
        get: () => snapshot,
        set: (shown: boolean, only?: boolean) => {
            const nextOnly = only === undefined ? snapshot.only : only;
            if (snapshot.shown === shown && snapshot.only === nextOnly)
                return;
            snapshot = { shown, only: nextOnly };
            emit();
        },
        setShown: (shown: boolean) => {
            if (snapshot.shown === shown)
                return;
            snapshot = { shown, only: snapshot.only };
            emit();
        },
        subscribe: (listener: () => void) => {
            listeners.add(listener);
            return () => { listeners.delete(listener); };
        },
    };
}
export function useAppearanceHost(store: AppearanceHostStore): AppearanceHostSnapshot {
    return useSyncExternalStore(store.subscribe, store.get, store.get);
}
export type ElementHostStore = {
    get: () => HTMLElement | null;
    set: (el: HTMLElement | null) => void;
    subscribe: (listener: () => void) => () => void;
};
export function createElementHostStore(): ElementHostStore {
    let current: HTMLElement | null = null;
    const listeners = new Set<() => void>();
    return {
        get: () => current,
        set: (el: HTMLElement | null) => {
            if (current === el)
                return;
            current = el;
            for (const fn of listeners)
                fn();
        },
        subscribe: (listener: () => void) => {
            listeners.add(listener);
            return () => { listeners.delete(listener); };
        },
    };
}
export function useElementHost(store: ElementHostStore): HTMLElement | null {
    return useSyncExternalStore(store.subscribe, store.get, store.get);
}
