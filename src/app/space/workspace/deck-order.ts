"use client";
import { useCallback, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from "react";
import type { MobileGroup } from "./mobile-layout-memory.ts";
import { flattenTabs } from "./tree.ts";
type Insertion = {
    tids: string[];
    beforeId: string | null;
};
type OrderValue = {
    order: string[];
    pending: Insertion[];
    saveFailed: boolean;
};
type Store = {
    key: string;
    value: OrderValue;
    listeners: Set<() => void>;
    volatile: boolean;
};
export type DeckOrderState = {
    groups: MobileGroup[];
    reorder: (groupId: string, beforeId: string | null) => void;
    insert: (tids: string[], beforeId: string | null) => void;
    saveFailed: boolean;
};
const EMPTY: OrderValue = { order: [], pending: [], saveFailed: false };
const stores = new Map<string, Store>();
const identity = (value: unknown): value is string => typeof value === "string" && value.length > 0 && value.length <= 1024;
const identities = (value: unknown): string[] => Array.isArray(value) ? [...new Set(value.filter(identity))] : [];
const sameIds = (a: string[], b: string[]) => a.length === b.length && a.every((id, i) => id === b[i]);
const keyFor = (userId: string, spaceId: string) => `itsha_deck_order_v1:${JSON.stringify([userId, spaceId])}`;
function parse(raw: string | null): OrderValue {
    try {
        if (!raw || raw.length > 512 * 1024)
            return EMPTY;
        const value: unknown = JSON.parse(raw);
        if (!value || typeof value !== "object" || Array.isArray(value))
            return EMPTY;
        const data = value as {
            version?: unknown;
            order?: unknown;
            pending?: unknown;
        };
        if (data.version !== 1)
            return EMPTY;
        const pending: Insertion[] = [];
        if (Array.isArray(data.pending))
            for (const item of data.pending) {
                if (!item || typeof item !== "object" || Array.isArray(item))
                    continue;
                const row = item as {
                    tids?: unknown;
                    beforeId?: unknown;
                };
                const tids = identities(row.tids);
                if (tids.length && (row.beforeId === null || identity(row.beforeId)))
                    pending.push({ tids, beforeId: row.beforeId });
            }
        return { order: identities(data.order), pending, saveFailed: false };
    }
    catch {
        return EMPTY;
    }
}
function getStore(key: string): Store {
    let store = stores.get(key);
    if (!store) {
        let value = EMPTY;
        try {
            value = parse(localStorage.getItem(key));
        }
        catch { }
        store = { key, value, listeners: new Set(), volatile: false };
        stores.set(key, store);
    }
    return store;
}
function sameValue(a: OrderValue, b: OrderValue): boolean {
    return a.saveFailed === b.saveFailed && sameIds(a.order, b.order) && a.pending.length === b.pending.length &&
        a.pending.every((entry, i) => entry.beforeId === b.pending[i].beforeId && sameIds(entry.tids, b.pending[i].tids));
}
function publish(store: Store, value: OrderValue) {
    if (sameValue(store.value, value))
        return;
    store.value = value;
    store.listeners.forEach(notify => notify());
}
function save(store: Store, value: OrderValue) {
    let saveFailed = false;
    try {
        const raw = JSON.stringify({ version: 1, order: value.order, pending: value.pending });
        if (raw.length > 512 * 1024)
            throw new Error("order-too-large");
        localStorage.setItem(store.key, raw);
        store.volatile = false;
    }
    catch {
        saveFailed = true;
        store.volatile = true;
    }
    publish(store, { ...value, saveFailed });
}
function appendMissing(order: string[], groups: MobileGroup[]): string[] {
    const known = new Set(order), added: string[] = [];
    for (const group of groups)
        if (!known.has(group.id)) {
            known.add(group.id);
            added.push(group.id);
        }
    return added.length ? [...order, ...added] : order;
}
function placeBefore(order: string[], moving: string[], beforeId: string | null): string[] {
    const ids = new Set(moving);
    if (!moving.length || (beforeId !== null && ids.has(beforeId)))
        return order;
    const remaining = order.filter(id => !ids.has(id));
    const target = beforeId === null ? -1 : remaining.indexOf(beforeId);
    remaining.splice(target < 0 ? remaining.length : target, 0, ...moving);
    return sameIds(order, remaining) ? order : remaining;
}
function reconcile(value: OrderValue, groups: MobileGroup[]): OrderValue {
    let order = appendMissing(value.order, groups);
    let pending = value.pending;
    if (pending.length) {
        const owners = new Map<string, string>();
        for (const group of groups)
            for (const tab of flattenTabs(group.layout))
                owners.set(tab.tid, group.id);
        const waiting: Insertion[] = [];
        for (const insertion of pending) {
            if (!insertion.tids.every(tid => owners.has(tid))) {
                waiting.push(insertion);
                continue;
            }
            const moving = [...new Set(insertion.tids.map(tid => owners.get(tid)!))];
            order = placeBefore(order, moving, insertion.beforeId);
        }
        if (waiting.length !== pending.length)
            pending = waiting;
    }
    return order === value.order && pending === value.pending ? value : { ...value, order, pending };
}
export function useDeckOrder(userId: string, spaceId: string, groups: MobileGroup[]): DeckOrderState {
    const key = useMemo(() => keyFor(userId, spaceId), [userId, spaceId]);
    const currentGroups = useRef({ key, groups });
    const subscribe = useCallback((notify: () => void) => {
        const store = getStore(key);
        if (!store.listeners.size && !store.volatile) {
            try {
                publish(store, parse(localStorage.getItem(key)));
            }
            catch { }
        }
        store.listeners.add(notify);
        const onStorage = (event: StorageEvent) => {
            if (event.key !== null && event.key !== key)
                return;
            store.volatile = false;
            publish(store, event.key === null ? EMPTY : parse(event.newValue));
        };
        window.addEventListener("storage", onStorage);
        return () => { store.listeners.delete(notify); window.removeEventListener("storage", onStorage); };
    }, [key]);
    const getSnapshot = useCallback(() => getStore(key).value, [key]);
    const value = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
    const projected = useMemo(() => reconcile(value, groups), [value, groups]);
    const ordered = useMemo(() => {
        const byId = new Map(groups.map(group => [group.id, group]));
        const result = projected.order.flatMap(id => { const group = byId.get(id); return group ? [group] : []; });
        return result.length === groups.length && result.every((group, i) => group === groups[i]) ? groups : result;
    }, [projected.order, groups]);
    useLayoutEffect(() => {
        currentGroups.current = { key, groups };
        const store = getStore(key), next = reconcile(store.value, groups);
        if (next !== store.value)
            save(store, next);
    }, [key, groups, value]);
    const reorder = useCallback((groupId: string, beforeId: string | null) => {
        if (currentGroups.current.key !== key)
            return;
        const groups = currentGroups.current.groups;
        if (!groups.some(group => group.id === groupId) || beforeId === groupId ||
            (beforeId !== null && !groups.some(group => group.id === beforeId)))
            return;
        const store = getStore(key), current = reconcile(store.value, groups);
        const order = placeBefore(current.order, [groupId], beforeId);
        if (order !== store.value.order || current.pending !== store.value.pending || store.value.saveFailed)
            save(store, { ...current, order });
    }, [key]);
    const insert = useCallback((tids: string[], beforeId: string | null) => {
        if (currentGroups.current.key !== key)
            return;
        const validTids = identities(tids);
        if (!validTids.length || (beforeId !== null && !identity(beforeId)))
            return;
        const store = getStore(key);
        const next = reconcile({ ...store.value, pending: [...store.value.pending, { tids: validTids, beforeId }] }, currentGroups.current.groups);
        save(store, next);
    }, [key]);
    return { groups: ordered, reorder, insert, saveFailed: value.saveFailed };
}
