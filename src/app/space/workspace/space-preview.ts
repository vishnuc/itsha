"use client";
import { useCallback, useSyncExternalStore } from "react";
import type { SpaceState } from "./space-state.ts";
export type SpacePreview = Pick<SpaceState, "layout" | "floats" | "mode">;
type Store = {
    snapshot: ReadonlyMap<string, SpacePreview>;
    signatures: Map<string, string>;
    listeners: Set<() => void>;
    queued: boolean;
};
const EMPTY: ReadonlyMap<string, SpacePreview> = new Map();
const stores = new Map<string, Store>();
function storeFor(userId: string): Store {
    let store = stores.get(userId);
    if (!store) {
        store = { snapshot: EMPTY, signatures: new Map(), listeners: new Set(), queued: false };
        stores.set(userId, store);
    }
    return store;
}
export function publishSpacePreview(userId: string, spaceId: string, state: SpacePreview): void {
    if (typeof window === 'undefined' || !userId || !spaceId)
        return;
    const store = storeFor(userId), preview = { layout: state.layout, floats: state.floats, mode: state.mode };
    const signature = JSON.stringify(preview);
    if (store.signatures.get(spaceId) === signature)
        return;
    store.signatures.set(spaceId, signature);
    store.snapshot = new Map(store.snapshot).set(spaceId, preview);
    if (store.queued)
        return;
    store.queued = true;
    queueMicrotask(() => { store.queued = false; store.listeners.forEach(listener => listener()); });
}
export function useSpacePreviews(userId: string): ReadonlyMap<string, SpacePreview> {
    const subscribe = useCallback((listener: () => void) => {
        const store = storeFor(userId);
        store.listeners.add(listener);
        return () => { store.listeners.delete(listener); };
    }, [userId]);
    const snapshot = useCallback(() => storeFor(userId).snapshot, [userId]);
    return useSyncExternalStore(subscribe, snapshot, () => EMPTY);
}
