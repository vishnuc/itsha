import { useCallback, useRef, useState, type SetStateAction } from "react";
import { isGuest } from "../../../local/adapters/unit_ea991d43e61385a6.ts";
import { guestNetworkAccount } from "../../../local/adapters/unit_aabb23877d28438c.ts";
import { demoStoreKey } from "../guest/demo-owner.ts";
const DEMO_DRAFT = "itsha-demo-input:";
const ownedDraftKey = (owner: string, key: string) => DEMO_DRAFT + JSON.stringify([owner, key.replaceAll("guest_local", "{demo}")]);
function draftKey(key: string): string {
    return isGuest() && key.includes("guest_local") && !key.startsWith(DEMO_DRAFT) ? ownedDraftKey(demoStoreKey(guestNetworkAccount()), key) : key;
}
export const scopeLocalDraftKey = draftKey;
function parkedDraft(key: string): {
    owner: string;
    key: string;
    suffix: string;
} | null {
    const raw = key.slice(DEMO_DRAFT.length), end = raw.lastIndexOf("]") + 1;
    try {
        const parts = JSON.parse(raw.slice(0, end));
        return Array.isArray(parts) && typeof parts[0] === "string" && typeof parts[1] === "string"
            ? { owner: parts[0], key: parts[1], suffix: raw.slice(end) } : null;
    }
    catch {
        return null;
    }
}
export function preserveGuestDrafts(owner: string) {
    const copies: [
        string,
        string
    ][] = [];
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key?.includes("guest_local") && /draft|entry|input|composer/i.test(key)) {
            const raw = localStorage.getItem(key), writer = key.match(/^(.*)(__[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})$/i);
            if (raw !== null)
                copies.push([ownedDraftKey(owner, writer?.[1] ?? key) + (writer?.[2] ?? ""), raw]);
        }
    }
    for (const [key, raw] of copies)
        if (localStorage.getItem(key) === null)
            localStorage.setItem(key, raw);
}
export function copyGuestDrafts(owner: string, targetOwner: string, namespace?: string, idMap: Record<string, string> = {}) {
    const copies: [
        string,
        string
    ][] = [];
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key?.startsWith(DEMO_DRAFT))
            continue;
        const parts = parkedDraft(key);
        if (!parts || parts.owner !== owner)
            continue;
        const raw = localStorage.getItem(key);
        if (raw === null)
            continue;
        let target = parts.key;
        if (namespace) {
            if (!target.startsWith("itsha_ws_{demo}_dsp_{demo}_"))
                continue;
            target = namespace + target.slice("itsha_ws_{demo}_dsp_{demo}_".length);
            for (const [from, to] of Object.entries(idMap))
                if (from.startsWith("t_") || from.startsWith("preset:"))
                    target = target.split(from).join(to);
        }
        else
            target = ownedDraftKey(targetOwner, target);
        copies.push([target + parts.suffix, raw]);
    }
    for (const [key, raw] of copies)
        if (localStorage.getItem(key) === null)
            localStorage.setItem(key, raw);
}
export function clearGuestDrafts(owner: string) {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key?.startsWith(DEMO_DRAFT))
            continue;
        if (parkedDraft(key)?.owner === owner)
            keys.push(key);
    }
    for (const key of keys)
        localStorage.removeItem(key);
}
export type DraftReceipt<T> = {
    key: string;
    raw: string;
    value: T;
};
export type DraftStorage = Pick<Storage, "length" | "key" | "getItem" | "setItem" | "removeItem">;
export function createDraftStore<T>(storage: DraftStorage, legacyKey: string, parse: (value: unknown) => T | null, writer = crypto.randomUUID()) {
    legacyKey = draftKey(legacyKey);
    const key = `${legacyKey}__${writer}`;
    let mine: DraftReceipt<T> | null = null;
    const acknowledge = (receipts: DraftReceipt<T>[]) => {
        for (const receipt of receipts) {
            try {
                if (storage.getItem(receipt.key) === receipt.raw)
                    storage.removeItem(receipt.key);
                if (localFailures.get(receipt.key) === receipt.raw)
                    localFailures.delete(receipt.key);
            }
            catch (error) {
                if (!localFailures.has(receipt.key))
                    localFailures.set(receipt.key, receipt.raw);
                throw error;
            }
        }
    };
    return {
        read(): DraftReceipt<T>[] {
            const keys: string[] = [];
            for (let i = 0; i < storage.length; i++) {
                const k = storage.key(i);
                if (k === legacyKey || k?.startsWith(`${legacyKey}__`))
                    keys.push(k);
            }
            const out: DraftReceipt<T>[] = [];
            for (const k of keys.sort()) {
                const raw = storage.getItem(k);
                if (raw === null)
                    continue;
                try {
                    const value = parse(JSON.parse(raw));
                    if (value !== null)
                        out.push({ key: k, raw, value });
                }
                catch { }
            }
            return out;
        },
        write(value: T): DraftReceipt<T> {
            const raw = JSON.stringify(value);
            try {
                storage.setItem(key, raw);
                localFailures.delete(key);
            }
            catch (error) {
                localFailures.set(key, raw);
                throw error;
            }
            mine = { key, raw, value };
            return mine;
        },
        clear() {
            if (mine)
                acknowledge([mine]);
            mine = null;
        },
        acknowledge,
    };
}
const draftWindow = typeof window === "undefined" ? null : window as Window & {
    __itshaLocalDraftFailures?: Map<string, string | null>;
    __itshaLocalDraftProblem?: () => string | null;
};
const localFailures = draftWindow ? (draftWindow.__itshaLocalDraftFailures ??= new Map<string, string | null>()) : new Map<string, string | null>();
if (draftWindow) {
    draftWindow.__itshaLocalDraftProblem = () => localFailures.size ? "Local draft storage is unavailable. Keep this preview open and retry." : null;
}
export function writeLocalDraft<T>(key: string, value: T): boolean {
    key = draftKey(key);
    let raw: string | null = null;
    try {
        raw = JSON.stringify(value);
        localStorage.setItem(key, raw);
        localFailures.delete(key);
        return true;
    }
    catch {
        localFailures.set(key, raw);
        return false;
    }
}
export function clearLocalDraft<T>(key: string, expected: T): boolean {
    key = draftKey(key);
    let raw: string | null = null;
    try {
        raw = JSON.stringify(expected);
        if (localStorage.getItem(key) === raw)
            localStorage.removeItem(key);
        if (localFailures.get(key) === raw)
            localFailures.delete(key);
        return true;
    }
    catch {
        if (!localFailures.has(key))
            localFailures.set(key, raw);
        return false;
    }
}
export function useLocalDraft<T>(rawKey: string, initial: T, parse: (value: unknown) => T | null) {
    const key = draftKey(rawKey);
    const read = () => {
        try {
            const raw = localStorage.getItem(key);
            return raw === null ? initial : parse(JSON.parse(raw)) ?? initial;
        }
        catch {
            return initial;
        }
    };
    const [state, setState] = useState(() => ({ key, value: read() }));
    const current = useRef(state);
    if (current.current.key !== key) {
        const next = { key, value: read() };
        current.current = next;
        setState(next);
    }
    const update = useCallback((action: SetStateAction<T>, persist: boolean) => {
        if (current.current.key !== key)
            return;
        const value = typeof action === "function" ? (action as (previous: T) => T)(current.current.value) : action;
        if (persist)
            writeLocalDraft(key, value);
        const next = { key, value };
        current.current = next;
        setState(next);
    }, [key]);
    const change = useCallback((value: SetStateAction<T>) => update(value, true), [update]);
    const display = useCallback((value: SetStateAction<T>) => update(value, false), [update]);
    const clear = useCallback((expected: T = current.current.value) => clearLocalDraft(key, expected), [key]);
    return { value: current.current.value, change, display, clear };
}
