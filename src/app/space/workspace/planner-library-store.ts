"use client";
import { useSyncExternalStore } from "react";
import { libraryKind, type LibraryEntry, type LibraryType } from "./planner-library.ts";
import type { ToolKind } from "./tools.ts";
import { onReadWake, readWithRecovery } from "./read-recovery.ts";
import { currentNamespace } from "./persist.ts";
type State = {
    entries: LibraryEntry[];
    loaded: boolean;
    error?: boolean;
};
const emptyDirectory: State = { entries: [], loaded: false };
let state = emptyDirectory;
const subs = new Set<(s: State) => void>();
let inflight: Promise<void> | null = null;
let loadedAt = 0;
const LIBRARY_FRESH_MS = 30000;
let namespace = "", controller = new AbortController();
const emit = () => {
    const snap = { ...state };
    for (const cb of subs)
        cb(snap);
};
export const libraryName = (id: string): string | null => state.entries.find((e) => e.id === id)?.name ?? null;
const API = "/api/tools/templates";
export function warmLibrary(): Promise<void> {
    if (namespace === currentNamespace() && state.loaded && !state.error && Date.now() - loadedAt < LIBRARY_FRESH_MS)
        return Promise.resolve();
    return refreshLibrary();
}
export function refreshLibrary(): Promise<void> {
    const owner = currentNamespace();
    if (namespace !== owner) {
        controller.abort();
        controller = new AbortController();
        namespace = owner;
        inflight = null;
        loadedAt = 0;
        state = emptyDirectory;
    }
    if (inflight)
        return inflight;
    if (state.error) {
        state = { ...state, error: false };
        emit();
    }
    const readController = controller;
    const flight = (async () => {
        try {
            const data = await readWithRecovery(async (signal) => {
                const r = await fetch(API, { cache: "no-store", signal });
                if (!r.ok)
                    throw Error("load");
                return await r.json() as {
                    entries?: LibraryEntry[];
                };
            }, readController.signal, true);
            if (owner !== currentNamespace() || readController.signal.aborted)
                return;
            const entries = (data.entries ?? []).map(e => ({ ...e, kind: libraryKind(e) }));
            loadedAt = Date.now();
            const unchanged = state.loaded && !state.error && JSON.stringify(state.entries) === JSON.stringify(entries);
            if (!unchanged) {
                state = { entries, loaded: true };
                emit();
            }
        }
        catch {
            if (owner !== currentNamespace() || readController.signal.aborted)
                return;
            const nextError = !state.loaded;
            if (state.error !== nextError) {
                state = { ...state, error: nextError };
                emit();
            }
        }
    })().finally(() => {
        if (inflight === flight)
            inflight = null;
    });
    inflight = flight;
    return flight;
}
export function subscribeLibrary(cb: (s: State) => void): () => void {
    if (namespace !== currentNamespace())
        void refreshLibrary();
    subs.add(cb);
    cb({ ...state });
    if (!state.loaded)
        void refreshLibrary();
    return () => { subs.delete(cb); };
}
export const libraryOf = (s: State, type: LibraryType) => s.entries.filter((e) => e.type === type);
const readDirectory = () => namespace === currentNamespace() ? state : emptyDirectory;
export const useLibraryDirectory = () => useSyncExternalStore(subscribeLibrary, readDirectory, () => emptyDirectory);
export type LibraryReply = {
    ok: true;
    entry: LibraryEntry;
} | {
    ok: false;
    message: string;
};
async function write(method: "POST" | "PATCH", body: Record<string, unknown>): Promise<LibraryReply> {
    const owner = currentNamespace();
    try {
        const r = await fetch(API, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
        const data = (await r.json().catch(() => ({}))) as {
            entry?: LibraryEntry;
            message?: string;
        };
        if (owner !== currentNamespace())
            return { ok: false, message: "Your account changed. Open Templates and try again." };
        if (!r.ok || !data.entry)
            return { ok: false, message: data.message ?? "Couldn’t save. Check your connection and try again." };
        const e = { ...data.entry, kind: libraryKind(data.entry) };
        state = { ...state, entries: state.entries.some((x) => x.id === e.id) ? state.entries.map((x) => (x.id === e.id ? e : x)) : [...state.entries, e] };
        emit();
        return { ok: true, entry: e };
    }
    catch {
        return { ok: false, message: "Couldn’t save. Check your connection and try again." };
    }
}
export const saveLibrary = (type: LibraryType, name: string, payload: unknown, description = "", kind: ToolKind = "planner") => write("POST", { type, kind, name, description, payload });
export const updateLibrary = (id: string, patch: {
    name?: string;
    description?: string;
    payload?: unknown;
}) => write("PATCH", { id, ...patch });
export async function deleteLibrary(id: string): Promise<boolean> {
    try {
        const r = await fetch(`${API}?id=${encodeURIComponent(id)}`, { method: "DELETE" });
        if (!r.ok)
            return false;
        state = { ...state, entries: state.entries.filter((x) => x.id !== id) };
        emit();
        return true;
    }
    catch {
        return false;
    }
}
export async function libraryPayload(id: string): Promise<unknown | null> {
    try {
        const r = await fetch(`${API}?id=${encodeURIComponent(id)}`, { cache: "no-store" });
        if (!r.ok)
            return null;
        const { entry } = (await r.json()) as {
            entry?: LibraryEntry & {
                payload: unknown;
            };
        };
        return entry?.payload ?? null;
    }
    catch {
        return null;
    }
}
if (typeof document !== "undefined") {
    window.addEventListener("itsha:sync-resource", (event: Event) => {
        if ((event as CustomEvent).detail?.path?.startsWith(API) && subs.size)
            void refreshLibrary();
    });
    onReadWake(() => {
        if (subs.size)
            void refreshLibrary();
    });
}
